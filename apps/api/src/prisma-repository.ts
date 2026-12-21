import { Prisma, PrismaClient } from "@prisma/client";
import {
  AuditEntry,
  DEPARTMENT_NAMES,
  Dealer,
  DepartmentId,
  Due,
  InboxRecord,
  Owner,
  Plot,
  RecordFields,
  SEED_DEALERS,
  SEED_DUES,
  SEED_OWNERS,
  SEED_PLOTS,
  SEED_USERS,
  StaffUser,
  Toolset,
} from "@one-inbox/shared";
import { randomUUID } from "crypto";
import { Repository } from "./repository";

const RECORD_INCLUDE = {
  message: true,
  followUps: { orderBy: { at: "asc" } },
  agentRuns: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.RecordInclude;

type RecordRow = Prisma.RecordGetPayload<{ include: typeof RECORD_INCLUDE }>;

function toInboxRecord(row: RecordRow): InboxRecord {
  const latestRun = row.agentRuns[row.agentRuns.length - 1];
  return {
    id: row.id,
    department: row.department as DepartmentId,
    departmentName: DEPARTMENT_NAMES[row.department as DepartmentId],
    status: row.status,
    title: row.title,
    summary: row.summary,
    confidence: row.confidence,
    fields: (row.fields ?? {}) as RecordFields,
    missingFields: row.missingFields,
    followUpQuestion: row.followUpQuestion,
    injectionSuspected: row.injectionSuspected,
    message: {
      id: row.message.id,
      channel: row.message.channel,
      rawText: row.message.rawText,
      transcript: row.message.transcript ?? undefined,
      ocrText: row.message.ocrText ?? undefined,
      fileName: row.message.fileName ?? undefined,
      receivedAt: row.message.receivedAt.toISOString(),
    },
    toolCalls: (latestRun?.toolCalls ?? []) as unknown as InboxRecord["toolCalls"],
    followUps: row.followUps.map((f) => ({
      id: f.id,
      question: f.question,
      answer: f.answer ?? undefined,
      askedBy: f.askedBy,
      at: f.at.toISOString(),
    })),
    provider: latestRun?.provider,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * PostgreSQL repository via Prisma. Active when DATABASE_URL is set.
 * Persists users, plots, owners, dealers, dues, messages, records, agent
 * runs (tool-call traces), follow-ups and the audit log. The agent's lookup
 * tools query the same tables, so verification runs against live data.
 */
export class PrismaRepository implements Repository {
  readonly database = "postgres" as const;
  readonly tools: Toolset;
  readonly prisma: PrismaClient;

  constructor(prisma?: PrismaClient) {
    this.prisma = prisma ?? new PrismaClient();
    this.tools = this.buildToolset();
  }

  async ensureReferenceData(): Promise<void> {
    const db = this.prisma;
    for (const user of SEED_USERS) {
      await db.user.upsert({
        where: { email: user.email },
        update: { name: user.name, department: user.department, password: user.password },
        create: { ...user },
      });
    }
    for (const owner of SEED_OWNERS) {
      await db.owner.upsert({
        where: { name: owner.name },
        update: { phone: owner.phone },
        create: { name: owner.name, phone: owner.phone },
      });
    }
    for (const dealer of SEED_DEALERS) {
      await db.dealer.upsert({
        where: { name: dealer.name },
        update: { contactPerson: dealer.contactPerson, phone: dealer.phone },
        create: { ...dealer },
      });
    }
    for (const plot of SEED_PLOTS) {
      const owner = plot.ownerName
        ? await db.owner.findUnique({ where: { name: plot.ownerName } })
        : null;
      const data = {
        block: plot.block,
        sizeMarla: plot.sizeMarla,
        status: plot.status,
        pricePkr: plot.pricePkr,
        ownerId: owner?.id ?? null,
      };
      await db.plot.upsert({
        where: { id: plot.id },
        update: data,
        create: { id: plot.id, ...data },
      });
    }
    for (const due of SEED_DUES) {
      const owner = await db.owner.findUnique({ where: { name: due.ownerName } });
      const data = {
        ownerId: owner?.id ?? null,
        installmentsDue: due.installmentsDue,
        amountDuePkr: due.amountDuePkr,
        nextDueDate: new Date(due.nextDueDate),
      };
      await db.due.upsert({
        where: { plotId: due.plotId },
        update: data,
        create: { plotId: due.plotId, ...data },
      });
    }
  }

  async findUser(email: string, password: string): Promise<StaffUser | null> {
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, password },
    });
    if (!user) return null;
    return {
      email: user.email,
      name: user.name,
      department: user.department as DepartmentId,
      password: user.password,
    };
  }

  async listRecords(department?: string, status?: string): Promise<InboxRecord[]> {
    const rows = await this.prisma.record.findMany({
      where: {
        ...(department ? { department: department as DepartmentId } : {}),
        ...(status ? { status: status as InboxRecord["status"] } : {}),
      },
      include: RECORD_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toInboxRecord);
  }

  async getRecord(id: string): Promise<InboxRecord | null> {
    const row = await this.prisma.record.findUnique({
      where: { id },
      include: RECORD_INCLUDE,
    });
    return row ? toInboxRecord(row) : null;
  }

  async countRecords(): Promise<number> {
    return this.prisma.record.count();
  }

  async saveRecord(record: InboxRecord): Promise<InboxRecord> {
    const db = this.prisma;
    // Only link the plot FK when that plot really exists; the extracted
    // fields JSON keeps whatever the message said either way.
    const plotId = record.fields.plotId
      ? (await db.plot.findUnique({ where: { id: record.fields.plotId } }))?.id ?? null
      : null;

    await db.$transaction(async (tx) => {
      await tx.message.upsert({
        where: { id: record.message.id },
        update: {
          channel: record.message.channel,
          rawText: record.message.rawText,
          transcript: record.message.transcript ?? null,
          ocrText: record.message.ocrText ?? null,
          fileName: record.message.fileName ?? null,
        },
        create: {
          id: record.message.id,
          channel: record.message.channel,
          rawText: record.message.rawText,
          transcript: record.message.transcript ?? null,
          ocrText: record.message.ocrText ?? null,
          fileName: record.message.fileName ?? null,
          receivedAt: new Date(record.message.receivedAt),
        },
      });
      const data = {
        department: record.department,
        status: record.status,
        title: record.title,
        summary: record.summary,
        confidence: record.confidence,
        fields: record.fields as Prisma.InputJsonValue,
        missingFields: record.missingFields,
        followUpQuestion: record.followUpQuestion,
        injectionSuspected: record.injectionSuspected,
        plotId,
      };
      await tx.record.upsert({
        where: { id: record.id },
        update: data,
        create: {
          id: record.id,
          ...data,
          messageId: record.message.id,
          createdAt: new Date(record.createdAt),
        },
      });
      // Follow-ups and the agent trace are rewritten wholesale so edits,
      // answers and re-runs persist exactly as the API returned them.
      await tx.followUp.deleteMany({ where: { recordId: record.id } });
      if (record.followUps.length > 0) {
        await tx.followUp.createMany({
          data: record.followUps.map((f) => ({
            id: f.id,
            recordId: record.id,
            question: f.question,
            answer: f.answer ?? null,
            askedBy: f.askedBy,
            at: new Date(f.at),
          })),
        });
      }
      await tx.agentRun.deleteMany({ where: { recordId: record.id } });
      await tx.agentRun.create({
        data: {
          recordId: record.id,
          provider: record.provider ?? "local-fallback",
          toolCalls: record.toolCalls as unknown as Prisma.InputJsonValue,
          confidence: record.confidence,
        },
      });
    });

    const saved = await this.getRecord(record.id);
    return saved ?? record;
  }

  async listAudit(): Promise<AuditEntry[]> {
    const rows = await this.prisma.auditLog.findMany({
      orderBy: { at: "desc" },
      take: 500,
    });
    return rows.map((row) => ({
      id: row.id,
      action: row.action,
      recordId: row.recordId ?? undefined,
      actor: row.actorName,
      detail: row.detail,
      at: row.at.toISOString(),
    }));
  }

  async addAudit(
    action: string,
    recordId: string | undefined,
    actor: string,
    detail: string,
  ): Promise<AuditEntry> {
    const [record, user] = await Promise.all([
      recordId
        ? this.prisma.record.findUnique({ where: { id: recordId }, select: { id: true } })
        : Promise.resolve(null),
      this.prisma.user.findFirst({
        where: { email: { equals: actor, mode: "insensitive" } },
        select: { id: true },
      }),
    ]);
    const row = await this.prisma.auditLog.create({
      data: {
        action,
        recordId: record?.id ?? null,
        actorId: user?.id ?? null,
        actorName: actor,
        detail,
      },
    });
    return {
      id: row.id,
      action: row.action,
      recordId: row.recordId ?? undefined,
      actor: row.actorName,
      detail: row.detail,
      at: row.at.toISOString(),
    };
  }

  async close(): Promise<void> {
    await this.prisma.$disconnect();
  }

  private buildToolset(): Toolset {
    const db = this.prisma;
    const toPlot = (p: {
      id: string;
      block: string;
      sizeMarla: number;
      status: string;
      pricePkr: number;
      owner?: { name: string } | null;
    }): Plot => ({
      id: p.id,
      block: p.block,
      sizeMarla: p.sizeMarla,
      status: p.status as Plot["status"],
      pricePkr: p.pricePkr,
      ownerName: p.owner?.name,
    });

    return {
      async search_plots({ block, sizeMarla, status }) {
        const rows = await db.plot.findMany({
          where: {
            ...(block ? { block: { equals: block, mode: "insensitive" } } : {}),
            ...(sizeMarla !== undefined ? { sizeMarla } : {}),
            ...(status ? { status } : {}),
          },
          include: { owner: { select: { name: true } } },
          orderBy: { id: "asc" },
        });
        return rows.map(toPlot);
      },
      async get_plot({ plotId }) {
        const row = await db.plot.findFirst({
          where: { id: { equals: plotId, mode: "insensitive" } },
          include: { owner: { select: { name: true } } },
        });
        return row ? toPlot(row) : null;
      },
      async get_owner({ plotId, name }): Promise<Owner | null> {
        const include = { plots: { select: { id: true } } } as const;
        let row = null;
        if (plotId) {
          const plot = await db.plot.findFirst({
            where: { id: { equals: plotId, mode: "insensitive" } },
            select: { ownerId: true },
          });
          if (plot?.ownerId) {
            row = await db.owner.findUnique({ where: { id: plot.ownerId }, include });
          }
        }
        if (!row && name) {
          row = await db.owner.findFirst({
            where: { name: { contains: name, mode: "insensitive" } },
            include,
          });
        }
        if (!row) return null;
        return { name: row.name, phone: row.phone, plotIds: row.plots.map((p) => p.id) };
      },
      async get_dealer({ name }): Promise<Dealer | null> {
        const row =
          (await db.dealer.findFirst({
            where: { name: { contains: name, mode: "insensitive" } },
          })) ??
          (await db.dealer.findFirst({
            where: { contactPerson: { equals: name, mode: "insensitive" } },
          }));
        if (!row) return null;
        return { name: row.name, contactPerson: row.contactPerson, phone: row.phone };
      },
      async get_dues({ plotId }): Promise<Due | null> {
        const row = await db.due.findFirst({
          where: { plotId: { equals: plotId, mode: "insensitive" } },
          include: { owner: { select: { name: true } } },
        });
        if (!row) return null;
        return {
          plotId: row.plotId,
          ownerName: row.owner?.name ?? "",
          installmentsDue: row.installmentsDue,
          amountDuePkr: row.amountDuePkr,
          nextDueDate: row.nextDueDate.toISOString().slice(0, 10),
        };
      },
      // The draft itself is persisted by Repository.saveRecord right after
      // the pipeline runs; this mirrors the seed toolset's contract.
      create_draft_record(input) {
        return {
          draftId: `draft-${randomUUID()}`,
          status: "pending_review",
          department: input.department,
          title: input.title,
        };
      },
    };
  }
}
