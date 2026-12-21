export type DepartmentId =
  | "sales"
  | "finance"
  | "recovery"
  | "support"
  | "marketing"
  | "transfer";

export type RecordStatus =
  | "pending_review"
  | "needs_follow_up"
  | "confirmed"
  | "rejected";

export interface Department {
  id: DepartmentId | string;
  name: string;
  pending: number;
  confirmed: number;
  needsFollowUp: number;
}

export interface RecordFields {
  plotId?: string;
  block?: string;
  sizeMarla?: number;
  personName?: string;
  phone?: string;
  amountPkr?: number;
  budgetPkr?: number;
  tokenPkr?: number;
  installmentYears?: number;
  dealerName?: string;
  dueDate?: string;
  issue?: string;
  secondaryIssue?: string;
  notes?: string;
  [key: string]: string | number | undefined;
}

export interface IntakeMessage {
  id: string;
  channel: string;
  rawText: string;
  transcript?: string | null;
  ocrText?: string | null;
  fileName?: string | null;
  receivedAt: string;
}

export interface ToolCall {
  tool: string;
  args: unknown;
  resultSummary: string;
  at: string;
}

export interface FollowUp {
  id: string;
  question: string;
  answer?: string | null;
  askedBy: string;
  at: string;
}

export interface InboxRecord {
  id: string;
  department: DepartmentId | string;
  departmentName: string;
  status: RecordStatus;
  title: string;
  summary: string;
  confidence: number;
  fields: RecordFields;
  missingFields: string[];
  followUpQuestion: string | null;
  injectionSuspected: boolean;
  message: IntakeMessage;
  toolCalls: ToolCall[];
  followUps: FollowUp[];
  createdAt: string;
  updatedAt: string;
}

export interface Health {
  ok: boolean;
  provider: string;
  database: string;
}

export interface SessionUser {
  email: string;
  name: string;
  department: string;
}

export interface Session {
  token: string;
  user: SessionUser;
}

export interface Stats {
  total: number;
  pending: number;
  confirmed: number;
  rejected: number;
  needsFollowUp: number;
  byDepartment: Record<string, number> | Array<{ department: string; count: number }>;
  avgConfidence: number;
}

/** Audit shape is owned by the API; render defensively. */
export interface AuditEntry {
  id?: string;
  recordId?: string;
  record_id?: string;
  action?: string;
  actor?: string;
  user?: string;
  detail?: string;
  details?: string;
  message?: string;
  createdAt?: string;
  at?: string;
  [key: string]: unknown;
}

export const DEPARTMENTS: Array<{ id: DepartmentId; name: string; short: string }> = [
  { id: "sales", name: "Sales", short: "Sales" },
  { id: "finance", name: "Finance", short: "Finance" },
  { id: "recovery", name: "Recovery", short: "Recovery" },
  { id: "support", name: "Customer Service and Complaints", short: "Support" },
  { id: "marketing", name: "Marketing and Leads", short: "Marketing" },
  { id: "transfer", name: "File Transfer and Possession", short: "Transfer" },
];

export const SEEDED_USERS = DEPARTMENTS.map((d) => ({
  department: d.id,
  label: d.short,
  email: `${d.id}@etihad.local`,
}));

export const FIELD_LABELS: Record<string, string> = {
  plotId: "Plot ID",
  block: "Block",
  sizeMarla: "Size (marla)",
  personName: "Person name",
  phone: "Phone",
  amountPkr: "Amount (PKR)",
  budgetPkr: "Budget (PKR)",
  tokenPkr: "Token / bayana (PKR)",
  installmentYears: "Installment years",
  dealerName: "Dealer",
  dueDate: "Due date",
  issue: "Issue",
  secondaryIssue: "Secondary issue",
  notes: "Notes",
};

export const FIELD_ORDER = Object.keys(FIELD_LABELS);
export const NUMERIC_FIELDS = new Set([
  "sizeMarla",
  "amountPkr",
  "budgetPkr",
  "tokenPkr",
  "installmentYears",
]);
export const MONEY_FIELDS = new Set(["amountPkr", "budgetPkr", "tokenPkr"]);
export const LONG_FIELDS = new Set(["issue", "secondaryIssue", "notes"]);
