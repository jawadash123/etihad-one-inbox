import {
  AuditEntry,
  InboxRecord,
  SEED_USERS,
  StaffUser,
  Toolset,
  createToolset,
} from "@one-inbox/shared";
import { randomUUID } from "crypto";

/**
 * Repository interface behind the API. Two adapters implement it:
 *  - InMemoryRepository (this file): seeded demo/eval store, used when
 *    DATABASE_URL is unset. Records reset when the API restarts.
 *  - PrismaRepository (prisma-repository.ts): PostgreSQL via Prisma, used
 *    when DATABASE_URL is set. Everything persists across restarts.
 * /health reports the active adapter via `database`.
 */
export interface Repository {
  readonly database: "postgres" | "in-memory-seed";
  /** Lookup tools for the agent pipeline, backed by this adapter's data. */
  readonly tools: Toolset;
  /** Upsert reference data (users, plots, owners, dealers, dues). No-op in memory. */
  ensureReferenceData(): Promise<void>;
  findUser(email: string, password: string): Promise<StaffUser | null>;
  listRecords(department?: string, status?: string): Promise<InboxRecord[]>;
  getRecord(id: string): Promise<InboxRecord | null>;
  countRecords(): Promise<number>;
  /** Insert a new record or persist mutations to an existing one. */
  saveRecord(record: InboxRecord): Promise<InboxRecord>;
  listAudit(): Promise<AuditEntry[]>;
  addAudit(
    action: string,
    recordId: string | undefined,
    actor: string,
    detail: string,
  ): Promise<AuditEntry>;
  close(): Promise<void>;
}

export class InMemoryRepository implements Repository {
  readonly database = "in-memory-seed" as const;
  readonly tools: Toolset = createToolset();
  private records: InboxRecord[] = [];
  private audit: AuditEntry[] = [];
  private readonly users: StaffUser[] = SEED_USERS;

  async ensureReferenceData(): Promise<void> {
    // Seed constants are already the reference data for this adapter.
  }

  async findUser(email: string, password: string): Promise<StaffUser | null> {
    return (
      this.users.find(
        (u) =>
          u.email.toLowerCase() === email.toLowerCase() &&
          u.password === password,
      ) ?? null
    );
  }

  async listRecords(department?: string, status?: string): Promise<InboxRecord[]> {
    return this.records.filter(
      (r) =>
        (!department || r.department === department) &&
        (!status || r.status === status),
    );
  }

  async getRecord(id: string): Promise<InboxRecord | null> {
    return this.records.find((r) => r.id === id) ?? null;
  }

  async countRecords(): Promise<number> {
    return this.records.length;
  }

  async saveRecord(record: InboxRecord): Promise<InboxRecord> {
    const index = this.records.findIndex((r) => r.id === record.id);
    if (index === -1) this.records.unshift(record);
    else this.records[index] = record;
    return record;
  }

  async listAudit(): Promise<AuditEntry[]> {
    return this.audit;
  }

  async addAudit(
    action: string,
    recordId: string | undefined,
    actor: string,
    detail: string,
  ): Promise<AuditEntry> {
    const entry: AuditEntry = {
      id: randomUUID(),
      action,
      recordId,
      actor,
      detail,
      at: new Date().toISOString(),
    };
    this.audit.unshift(entry);
    return entry;
  }

  async close(): Promise<void> {
    // Nothing to close.
  }
}
