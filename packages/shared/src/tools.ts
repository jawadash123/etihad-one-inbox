import { SEED_DEALERS, SEED_DUES, SEED_OWNERS, SEED_PLOTS } from "./seed";
import { Dealer, Due, Owner, Plot } from "./types";

/**
 * Read-only lookup tools (+ draft creation) shared by the API agent pipeline
 * and the MCP server. This seed-backed implementation is used when
 * DATABASE_URL is unset; the API's Prisma repository provides the same
 * Toolset interface against Postgres when DATABASE_URL is set. Methods may
 * return values or promises so both adapters satisfy one interface.
 */

export interface DraftRecordInput {
  department: string;
  title: string;
  summary?: string;
  fields?: Record<string, unknown>;
}

export interface Toolset {
  search_plots(args: { block?: string; sizeMarla?: number; status?: string }): Promise<Plot[]> | Plot[];
  get_plot(args: { plotId: string }): Promise<Plot | null> | Plot | null;
  get_owner(args: { plotId?: string; name?: string }): Promise<Owner | null> | Owner | null;
  get_dealer(args: { name: string }): Promise<Dealer | null> | Dealer | null;
  get_dues(args: { plotId: string }): Promise<Due | null> | Due | null;
  create_draft_record(args: DraftRecordInput):
    | Promise<{ draftId: string; status: string; department: string; title: string }>
    | { draftId: string; status: string; department: string; title: string };
}

export const TOOL_NAMES = [
  "search_plots",
  "get_plot",
  "get_owner",
  "get_dealer",
  "get_dues",
  "create_draft_record",
] as const;

export const TOOL_DESCRIPTIONS: Record<(typeof TOOL_NAMES)[number], string> = {
  search_plots: "Search plots by block (A-D), size in marla, and/or status (available/booked/sold).",
  get_plot: "Look up one plot by id, e.g. A-118.",
  get_owner: "Look up a plot owner by plot id or owner name.",
  get_dealer: "Look up a dealer/agency by name, e.g. Rehmat Estate.",
  get_dues: "Get outstanding installments/dues for a plot id.",
  create_draft_record:
    "Create a draft record for staff review. Drafts are never confirmed automatically; a human must confirm.",
};

let draftCounter = 0;

export function createToolset(): Toolset {
  const drafts: { draftId: string; input: DraftRecordInput }[] = [];
  return {
    search_plots({ block, sizeMarla, status }) {
      return SEED_PLOTS.filter(
        (p) =>
          (!block || p.block.toUpperCase() === block.toUpperCase()) &&
          (sizeMarla === undefined || p.sizeMarla === sizeMarla) &&
          (!status || p.status === status),
      );
    },
    get_plot({ plotId }) {
      return SEED_PLOTS.find((p) => p.id.toUpperCase() === plotId.toUpperCase()) ?? null;
    },
    get_owner({ plotId, name }) {
      if (plotId) {
        const owner = SEED_OWNERS.find((o) =>
          o.plotIds.some((id) => id.toUpperCase() === plotId.toUpperCase()),
        );
        if (owner) return owner;
      }
      if (name) {
        const needle = name.toLowerCase();
        return SEED_OWNERS.find((o) => o.name.toLowerCase().includes(needle)) ?? null;
      }
      return null;
    },
    get_dealer({ name }) {
      const needle = name.toLowerCase();
      return (
        SEED_DEALERS.find(
          (d) =>
            d.name.toLowerCase().includes(needle) ||
            needle.includes(d.name.toLowerCase()) ||
            d.contactPerson.toLowerCase() === needle,
        ) ?? null
      );
    },
    get_dues({ plotId }) {
      return SEED_DUES.find((d) => d.plotId.toUpperCase() === plotId.toUpperCase()) ?? null;
    },
    create_draft_record(input) {
      draftCounter += 1;
      const draftId = `draft-${draftCounter}`;
      drafts.push({ draftId, input });
      return { draftId, status: "pending_review", department: input.department, title: input.title };
    },
  };
}

export function summarizeToolResult(tool: string, result: unknown): string {
  if (result === null || result === undefined) return `${tool}: no match found`;
  if (Array.isArray(result)) {
    if (result.length === 0) return `${tool}: no matches`;
    const ids = result
      .slice(0, 5)
      .map((r) => (r as Plot).id)
      .filter(Boolean)
      .join(", ");
    return `${tool}: ${result.length} match(es)${ids ? ` (${ids})` : ""}`;
  }
  const r = result as Record<string, unknown>;
  if (tool === "get_plot") return `Plot ${r.id}: Block ${r.block}, ${r.sizeMarla} marla, ${r.status}, PKR ${r.pricePkr}`;
  if (tool === "get_owner") return `Owner ${r.name} (${r.phone}), plots ${(r.plotIds as string[]).join(", ")}`;
  if (tool === "get_dealer") return `Dealer ${r.name}, contact ${r.contactPerson} (${r.phone})`;
  if (tool === "get_dues")
    return `Dues for ${r.plotId}: ${r.installmentsDue} installment(s), PKR ${r.amountDuePkr}, next due ${r.nextDueDate}`;
  if (tool === "create_draft_record") return `Draft ${r.draftId} created for ${r.department} (pending human review)`;
  return `${tool}: ${JSON.stringify(result).slice(0, 160)}`;
}
