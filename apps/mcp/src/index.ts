#!/usr/bin/env node
/**
 * One Inbox MCP server (stdio). Exposes the same read-only lookup tools the
 * API agent uses, plus create_draft_record, backed by the shared seed data
 * in @one-inbox/shared. Drafts are for human review only; no tool here can
 * confirm, approve, pay, or delete anything.
 *
 * Uses the SDK's low-level Server with explicit JSON Schemas (the same
 * schemas the LLM tool-calling path uses).
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { TOOL_DESCRIPTIONS, createToolset } from "@one-inbox/shared";

const tools = createToolset();

const TOOL_DEFINITIONS = [
  {
    name: "search_plots",
    description: TOOL_DESCRIPTIONS.search_plots,
    inputSchema: {
      type: "object" as const,
      properties: {
        block: { type: "string", description: "Block letter A-D" },
        sizeMarla: { type: "number", description: "Plot size in marla" },
        status: { type: "string", enum: ["available", "booked", "sold"] },
      },
    },
  },
  {
    name: "get_plot",
    description: TOOL_DESCRIPTIONS.get_plot,
    inputSchema: {
      type: "object" as const,
      properties: { plotId: { type: "string", description: "e.g. A-118" } },
      required: ["plotId"],
    },
  },
  {
    name: "get_owner",
    description: TOOL_DESCRIPTIONS.get_owner,
    inputSchema: {
      type: "object" as const,
      properties: {
        plotId: { type: "string" },
        name: { type: "string" },
      },
    },
  },
  {
    name: "get_dealer",
    description: TOOL_DESCRIPTIONS.get_dealer,
    inputSchema: {
      type: "object" as const,
      properties: {
        name: { type: "string", description: "e.g. Rehmat Estate" },
      },
      required: ["name"],
    },
  },
  {
    name: "get_dues",
    description: TOOL_DESCRIPTIONS.get_dues,
    inputSchema: {
      type: "object" as const,
      properties: { plotId: { type: "string", description: "e.g. B-117" } },
      required: ["plotId"],
    },
  },
  {
    name: "create_draft_record",
    description: TOOL_DESCRIPTIONS.create_draft_record,
    inputSchema: {
      type: "object" as const,
      properties: {
        department: {
          type: "string",
          enum: ["sales", "finance", "recovery", "support", "marketing", "transfer"],
        },
        title: { type: "string" },
        summary: { type: "string" },
        fields: { type: "object" },
      },
      required: ["department", "title"],
    },
  },
];

type ToolName = (typeof TOOL_DEFINITIONS)[number]["name"];

const server = new Server(
  { name: "etihad-one-inbox", version: "0.1.0" },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOL_DEFINITIONS,
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const name = request.params.name as ToolName;
  const args = (request.params.arguments ?? {}) as Record<string, unknown>;
  const known = TOOL_DEFINITIONS.some((t) => t.name === name);
  if (!known) {
    return {
      isError: true,
      content: [{ type: "text" as const, text: `Unknown tool: ${name}` }],
    };
  }
  const fn = (tools as unknown as Record<
    string,
    (a: Record<string, unknown>) => unknown
  >)[name];
  const result = await fn(args);
  return {
    content: [
      { type: "text" as const, text: JSON.stringify(result, null, 2) },
    ],
  };
});

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("MCP server failed:", err);
  process.exit(1);
});
