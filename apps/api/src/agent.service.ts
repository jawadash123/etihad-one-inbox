import { Injectable } from "@nestjs/common";
import {
  Channel,
  DEPARTMENT_NAMES,
  ExtractionResult,
  InboxRecord,
  ToolCallTrace,
  Toolset,
  createToolset,
  detectInjection,
  extractLocal,
  finalizeExtraction,
  summarizeToolResult,
} from "@one-inbox/shared";
import { randomUUID } from "crypto";
import { LlmService } from "./llm.service";

export interface IntakeInput {
  text: string;
  channel: Channel;
  transcript?: string;
  ocrText?: string;
  fileName?: string;
  /** e.g. voice/image received but transcription/OCR unavailable. */
  forceFollowUpQuestion?: string;
}

/**
 * Agent pipeline: classify + extract (LLM with tool calling when a key is
 * configured, deterministic local extractor otherwise / on any LLM error),
 * verify against lookup tools, then draft a record for human review.
 * Nothing here can confirm a record; confirmation is staff-only.
 */
@Injectable()
export class AgentService {
  private tools: Toolset;

  constructor(
    private readonly llm: LlmService,
    tools: Toolset = createToolset(),
  ) {
    this.tools = tools;
  }

  /** Point lookups at the active repository (seed data or Postgres). */
  useTools(tools: Toolset): void {
    this.tools = tools;
  }

  async process(input: IntakeInput): Promise<InboxRecord> {
    const now = new Date().toISOString();
    const toolCalls: ToolCallTrace[] = [];
    let extraction: ExtractionResult;

    if (this.llm.provider !== "local-fallback") {
      try {
        const { payload, toolCalls: llmCalls } = await this.llm.extract(
          input.text,
          this.tools,
        );
        toolCalls.push(...llmCalls);
        extraction = finalizeExtraction({
          department: payload.department,
          title: payload.title,
          summary: payload.summary,
          confidence: payload.confidence,
          fields: payload.fields,
          // Injection detection stays deterministic even on the LLM path.
          injectionSuspected: detectInjection(input.text),
          sourceText: input.text,
          llmFollowUpQuestion: payload.followUpQuestion ?? null,
        });
      } catch (err) {
        extraction = extractLocal(input.text);
        toolCalls.push({
          tool: "llm_fallback",
          args: { provider: this.llm.provider },
          resultSummary: `LLM extraction failed (${err instanceof Error ? err.message : "unknown error"}); local extractor used`,
          at: now,
        });
      }
    } else {
      extraction = extractLocal(input.text);
    }

    await this.enrichWithLookups(extraction, toolCalls);

    const draft = await this.tools.create_draft_record({
      department: extraction.department,
      title: extraction.title,
      summary: extraction.summary,
      fields: extraction.fields as Record<string, unknown>,
    });
    toolCalls.push({
      tool: "create_draft_record",
      args: { department: extraction.department, title: extraction.title },
      resultSummary: summarizeToolResult("create_draft_record", draft),
      at: new Date().toISOString(),
    });

    const status = input.forceFollowUpQuestion
      ? "needs_follow_up"
      : extraction.status;
    const followUpQuestion =
      input.forceFollowUpQuestion ?? extraction.followUpQuestion;

    return {
      id: randomUUID(),
      department: extraction.department,
      departmentName: DEPARTMENT_NAMES[extraction.department],
      status,
      title: extraction.title,
      summary: extraction.summary,
      confidence: extraction.confidence,
      fields: extraction.fields,
      missingFields: extraction.missingFields,
      followUpQuestion,
      injectionSuspected: extraction.injectionSuspected,
      message: {
        id: randomUUID(),
        channel: input.channel,
        rawText: input.text,
        transcript: input.transcript,
        ocrText: input.ocrText,
        fileName: input.fileName,
        receivedAt: now,
      },
      toolCalls,
      followUps: followUpQuestion
        ? [
            {
              id: randomUUID(),
              question: followUpQuestion,
              askedBy: "agent",
              at: now,
            },
          ]
        : [],
      provider: this.llm.provider,
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Guarantee relevant read-only lookups run (and are traced) before the
   * draft is created, whichever extractor produced the fields, and fill
   * verified facts (block/size from plot, owner, canonical dealer) without
   * overwriting what the message itself said.
   */
  private async enrichWithLookups(
    extraction: ExtractionResult,
    toolCalls: ToolCallTrace[],
  ): Promise<void> {
    const f = extraction.fields;
    const already = (tool: string, key: string, value: unknown) =>
      toolCalls.some(
        (c) => c.tool === tool && JSON.stringify(c.args[key]) === JSON.stringify(value),
      );
    const trace = (tool: string, args: Record<string, unknown>, result: unknown) => {
      toolCalls.push({
        tool,
        args,
        resultSummary: summarizeToolResult(tool, result),
        at: new Date().toISOString(),
      });
    };

    if (f.plotId) {
      if (!already("get_plot", "plotId", f.plotId)) {
        const plot = await this.tools.get_plot({ plotId: f.plotId });
        trace("get_plot", { plotId: f.plotId }, plot);
        if (plot) {
          f.block = f.block ?? plot.block;
          f.sizeMarla = f.sizeMarla ?? plot.sizeMarla;
        }
      }
      if (!already("get_owner", "plotId", f.plotId)) {
        const owner = await this.tools.get_owner({ plotId: f.plotId });
        trace("get_owner", { plotId: f.plotId }, owner);
        if (owner && !f.personName && extraction.department !== "sales") {
          f.personName = owner.name;
        }
      }
      if (
        ["finance", "recovery", "transfer"].includes(extraction.department) &&
        !already("get_dues", "plotId", f.plotId)
      ) {
        const dues = await this.tools.get_dues({ plotId: f.plotId });
        trace("get_dues", { plotId: f.plotId }, dues);
      }
    } else if (f.block || f.sizeMarla) {
      const args = { block: f.block, sizeMarla: f.sizeMarla, status: "available" };
      const plots = await this.tools.search_plots(args);
      trace("search_plots", args as Record<string, unknown>, plots);
    }
    if (f.dealerName && !already("get_dealer", "name", f.dealerName)) {
      const dealer = await this.tools.get_dealer({ name: f.dealerName });
      trace("get_dealer", { name: f.dealerName }, dealer);
      if (dealer) f.dealerName = dealer.name;
    }
  }
}
