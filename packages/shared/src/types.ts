export const DEPARTMENT_IDS = [
  "sales",
  "finance",
  "recovery",
  "support",
  "marketing",
  "transfer",
] as const;

export type DepartmentId = (typeof DEPARTMENT_IDS)[number];

export const DEPARTMENT_NAMES: Record<DepartmentId, string> = {
  sales: "Sales",
  finance: "Finance",
  recovery: "Recovery",
  support: "Customer Service and Complaints",
  marketing: "Marketing and Leads",
  transfer: "File Transfer and Possession",
};

export type RecordStatus =
  | "pending_review"
  | "needs_follow_up"
  | "confirmed"
  | "rejected";

export type Channel = "text" | "voice" | "image";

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
}

export interface IntakeMessage {
  id: string;
  channel: Channel;
  rawText: string;
  transcript?: string;
  ocrText?: string;
  fileName?: string;
  receivedAt: string;
}

export interface ToolCallTrace {
  tool: string;
  args: Record<string, unknown>;
  resultSummary: string;
  at: string;
}

export interface FollowUp {
  id: string;
  question: string;
  answer?: string;
  askedBy: string;
  at: string;
}

export interface InboxRecord {
  id: string;
  department: DepartmentId;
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
  toolCalls: ToolCallTrace[];
  followUps: FollowUp[];
  /** Extraction provider: gemini | openai | local-fallback. */
  provider?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEntry {
  id: string;
  action: string;
  recordId?: string;
  actor: string;
  detail: string;
  at: string;
}

export interface StaffUser {
  email: string;
  name: string;
  department: DepartmentId;
  password: string;
}

export interface Plot {
  id: string;
  block: string;
  sizeMarla: number;
  status: "available" | "booked" | "sold";
  pricePkr: number;
  ownerName?: string;
}

export interface Owner {
  name: string;
  phone: string;
  plotIds: string[];
}

export interface Dealer {
  name: string;
  contactPerson: string;
  phone: string;
}

export interface Due {
  plotId: string;
  ownerName: string;
  installmentsDue: number;
  amountDuePkr: number;
  nextDueDate: string;
}

/** Result of classifying + extracting one message, before persistence. */
export interface ExtractionResult {
  department: DepartmentId;
  title: string;
  summary: string;
  confidence: number;
  fields: RecordFields;
  missingFields: string[];
  followUpQuestion: string | null;
  injectionSuspected: boolean;
  status: Extract<RecordStatus, "pending_review" | "needs_follow_up">;
}
