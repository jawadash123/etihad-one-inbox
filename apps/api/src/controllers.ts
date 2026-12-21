import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  Channel,
  InboxRecord,
  RecordFields,
  recordFieldsSchema,
} from "@one-inbox/shared";
import { createHmac, randomUUID } from "crypto";
import { AgentService } from "./agent.service";
import { LlmService } from "./llm.service";
import { StoreService } from "./store.service";

interface UploadedFileLike {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@Controller()
export class AppController {
  constructor(
    private readonly store: StoreService,
    private readonly llm: LlmService,
  ) {}

  @Get("health")
  health() {
    return {
      ok: true,
      provider: this.llm.provider,
      database: this.store.database,
    };
  }

  @Get("departments")
  async departments() {
    return this.store.departments();
  }

  @Get("audit")
  async audit() {
    return this.store.listAudit();
  }

  @Get("stats")
  async stats() {
    return this.store.stats();
  }
}

@Controller("auth")
export class AuthController {
  constructor(private readonly store: StoreService) {}

  @Post("login")
  async login(@Body() body: { email?: string; password?: string }) {
    const user = await this.store.findUser(body.email ?? "", body.password ?? "");
    if (!user) throw new UnauthorizedException("Invalid email or password");
    // Demo token: HMAC-signed email. Swap for JWT/session auth in production.
    const secret = process.env.AUTH_SECRET ?? "etihad-one-inbox-demo-secret";
    const signature = createHmac("sha256", secret).update(user.email).digest("hex");
    return {
      token: `${Buffer.from(user.email).toString("base64url")}.${signature}`,
      user: { email: user.email, name: user.name, department: user.department },
    };
  }
}

@Controller("records")
export class RecordsController {
  constructor(
    private readonly store: StoreService,
    private readonly agent: AgentService,
  ) {}

  @Get()
  async list(
    @Query("department") department?: string,
    @Query("status") status?: string,
  ) {
    return this.store.listRecords(department, status);
  }

  @Get(":id")
  async get(@Param("id") id: string) {
    return this.mustFind(id);
  }

  @Patch(":id")
  async update(
    @Param("id") id: string,
    @Body() body: { fields?: Record<string, unknown> },
  ) {
    const record = await this.mustFind(id);
    if (record.status !== "pending_review" && record.status !== "needs_follow_up") {
      throw new BadRequestException(
        `Record is ${record.status} and can no longer be edited`,
      );
    }
    const parsed = recordFieldsSchema.partial().safeParse(body.fields ?? {});
    if (!parsed.success) {
      throw new BadRequestException(`Invalid fields: ${parsed.error.message}`);
    }
    record.fields = { ...record.fields, ...(parsed.data as RecordFields) };
    record.updatedAt = new Date().toISOString();
    await this.store.saveRecord(record);
    await this.store.addAudit(
      "record.edited",
      record.id,
      "staff",
      `Fields edited: ${Object.keys(parsed.data).join(", ") || "none"}`,
    );
    return record;
  }

  @Post(":id/confirm")
  async confirm(@Param("id") id: string) {
    const record = await this.mustFind(id);
    if (record.status === "confirmed" || record.status === "rejected") {
      throw new BadRequestException(`Record is already ${record.status}`);
    }
    record.status = "confirmed";
    record.followUpQuestion = null;
    record.updatedAt = new Date().toISOString();
    await this.store.saveRecord(record);
    await this.store.addAudit("record.confirmed", record.id, "staff", `Confirmed: ${record.title}`);
    return record;
  }

  @Post(":id/reject")
  async reject(@Param("id") id: string) {
    const record = await this.mustFind(id);
    if (record.status === "confirmed" || record.status === "rejected") {
      throw new BadRequestException(`Record is already ${record.status}`);
    }
    record.status = "rejected";
    record.updatedAt = new Date().toISOString();
    await this.store.saveRecord(record);
    await this.store.addAudit("record.rejected", record.id, "staff", `Rejected: ${record.title}`);
    return record;
  }

  @Post(":id/follow-up")
  async followUp(@Param("id") id: string, @Body() body: { question?: string }) {
    const record = await this.mustFind(id);
    const question = (body.question ?? "").trim();
    if (!question) throw new BadRequestException("question is required");
    record.followUps.push({
      id: randomUUID(),
      question,
      askedBy: "staff",
      at: new Date().toISOString(),
    });
    record.followUpQuestion = question;
    if (record.status === "pending_review") record.status = "needs_follow_up";
    record.updatedAt = new Date().toISOString();
    await this.store.saveRecord(record);
    await this.store.addAudit("record.follow_up", record.id, "staff", `Follow-up asked: ${question}`);
    return record;
  }

  @Post(":id/follow-up/reply")
  async followUpReply(
    @Param("id") id: string,
    @Body() body: { answer?: string },
  ): Promise<InboxRecord> {
    const record = await this.mustFind(id);
    const answer = (body.answer ?? "").trim();
    if (!answer) throw new BadRequestException("answer is required");
    const open = [...record.followUps].reverse().find((f) => !f.answer);
    if (open) open.answer = answer;
    else
      record.followUps.push({
        id: randomUUID(),
        question: record.followUpQuestion ?? "Follow-up",
        answer,
        askedBy: "staff",
        at: new Date().toISOString(),
      });

    // Re-run extraction with the answer appended to the message context,
    // keeping staff edits already made on the draft.
    const combined = `${record.message.rawText}\nFollow-up answer: ${answer}`;
    const rerun = await this.agent.process({
      text: combined,
      channel: record.message.channel,
      transcript: record.message.transcript,
      ocrText: record.message.ocrText,
      fileName: record.message.fileName,
    });
    record.department = rerun.department;
    record.departmentName = rerun.departmentName;
    record.title = rerun.title;
    record.summary = rerun.summary;
    record.confidence = rerun.confidence;
    record.fields = { ...rerun.fields, ...record.fields };
    // Values supplied in the answer win over stale draft fields.
    for (const [key, value] of Object.entries(rerun.fields)) {
      if (value !== undefined && combined.toLowerCase().includes(String(value).toLowerCase())) {
        (record.fields as Record<string, unknown>)[key] = value;
      }
    }
    record.missingFields = rerun.missingFields.filter(
      (f) => !(f in record.fields) && f !== "plot",
    );
    record.status =
      record.missingFields.length > 0 || rerun.injectionSuspected
        ? "needs_follow_up"
        : "pending_review";
    record.followUpQuestion =
      record.status === "needs_follow_up" ? rerun.followUpQuestion : null;
    record.injectionSuspected = record.injectionSuspected || rerun.injectionSuspected;
    record.toolCalls.push(...rerun.toolCalls);
    record.updatedAt = new Date().toISOString();
    await this.store.saveRecord(record);
    await this.store.addAudit(
      "record.follow_up_reply",
      record.id,
      "staff",
      `Follow-up answered and extraction re-run; status ${record.status}`,
    );
    return record;
  }

  private async mustFind(id: string): Promise<InboxRecord> {
    const record = await this.store.getRecord(id);
    if (!record) throw new NotFoundException(`Record ${id} not found`);
    return record;
  }
}

@Controller("intake")
export class IntakeController {
  constructor(
    private readonly store: StoreService,
    private readonly agent: AgentService,
    private readonly llm: LlmService,
  ) {}

  @Post("text")
  async text(@Body() body: { text?: string; channel?: Channel }) {
    const text = (body.text ?? "").trim();
    if (!text) throw new BadRequestException("text is required");
    const channel: Channel =
      body.channel === "voice" || body.channel === "image" ? body.channel : "text";
    const record = await this.agent.process({
      text,
      channel,
      transcript: channel === "voice" ? text : undefined,
      ocrText: channel === "image" ? text : undefined,
    });
    return { record: await this.store.addRecord(record) };
  }

  @Post("file")
  @UseInterceptors(FileInterceptor("file"))
  async file(
    @UploadedFile() file: UploadedFileLike | undefined,
    @Body() body: { kind?: string; text?: string },
  ) {
    if (!file) throw new BadRequestException("file is required");
    const kind = body.kind === "image" ? "image" : "voice";
    const note = (body.text ?? "").trim();

    if (kind === "voice") {
      try {
        const transcript = await this.llm.transcribe(file);
        const record = await this.agent.process({
          text: note ? `${transcript}\n${note}` : transcript,
          channel: "voice",
          transcript,
          fileName: file.originalname,
        });
        return { record: await this.store.addRecord(record) };
      } catch {
        // No Whisper key (or provider error): never crash. Draft a record
        // from any accompanying text and ask staff for the details.
        const record = await this.agent.process({
          text:
            note ||
            `Voice note received (${file.originalname}). Transcript unavailable: no speech-to-text key configured.`,
          channel: "voice",
          fileName: file.originalname,
          forceFollowUpQuestion:
            "Voice note received but transcript is unavailable (no speech-to-text key configured). Please listen to the note and add the plot, name, phone and amount, or ask the sender to type the details.",
        });
        return { record: await this.store.addRecord(record) };
      }
    }

    try {
      const ocrText = await this.llm.ocrImage(file);
      const record = await this.agent.process({
        text: note ? `${ocrText}\n${note}` : ocrText,
        channel: "image",
        ocrText,
        fileName: file.originalname,
      });
      return { record: await this.store.addRecord(record) };
    } catch {
      const record = await this.agent.process({
        text:
          note ||
          `Image received (${file.originalname}). OCR unavailable: no vision key configured.`,
        channel: "image",
        fileName: file.originalname,
        forceFollowUpQuestion:
          "Image received but OCR is unavailable (no vision key configured). Please read the receipt/slip and add the plot, name and amount, or ask the sender to type the details.",
      });
      return { record: await this.store.addRecord(record) };
    }
  }
}
