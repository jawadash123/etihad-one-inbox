import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import {
  AuditEntry,
  DEPARTMENT_IDS,
  DEPARTMENT_NAMES,
  InboxRecord,
  StaffUser,
} from "@one-inbox/shared";
import { AgentService } from "./agent.service";
import { PrismaRepository } from "./prisma-repository";
import { InMemoryRepository, Repository } from "./repository";
import { seedIfEmpty } from "./seed-database";

/**
 * Store facade over the repository adapter chosen at startup:
 * DATABASE_URL set   -> PrismaRepository (PostgreSQL, persistent)
 * DATABASE_URL unset -> InMemoryRepository (seeded demo/eval, resets)
 * /health reports the active mode honestly via `database`.
 */
@Injectable()
export class StoreService implements OnModuleInit, OnModuleDestroy {
  readonly repo: Repository;

  constructor(private readonly agent: AgentService) {
    this.repo = process.env.DATABASE_URL
      ? new PrismaRepository()
      : new InMemoryRepository();
  }

  get database(): "postgres" | "in-memory-seed" {
    return this.repo.database;
  }

  async onModuleInit(): Promise<void> {
    // The agent must verify against the same data the store persists.
    this.agent.useTools(this.repo.tools);
    const created = await seedIfEmpty(this.repo, this.agent);
    // eslint-disable-next-line no-console
    console.log(
      `One Inbox store: ${this.repo.database}` +
        (created > 0 ? `, seeded ${created} sample records` : ""),
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.repo.close();
  }

  findUser(email: string, password: string): Promise<StaffUser | null> {
    return this.repo.findUser(email, password);
  }

  addAudit(
    action: string,
    recordId: string | undefined,
    actor: string,
    detail: string,
  ): Promise<AuditEntry> {
    return this.repo.addAudit(action, recordId, actor, detail);
  }

  listAudit(): Promise<AuditEntry[]> {
    return this.repo.listAudit();
  }

  async addRecord(record: InboxRecord): Promise<InboxRecord> {
    const saved = await this.repo.saveRecord(record);
    await this.repo.addAudit(
      "record.created",
      saved.id,
      "agent",
      `Draft created in ${saved.departmentName} (${saved.status}, confidence ${saved.confidence.toFixed(2)})`,
    );
    return saved;
  }

  saveRecord(record: InboxRecord): Promise<InboxRecord> {
    return this.repo.saveRecord(record);
  }

  listRecords(department?: string, status?: string): Promise<InboxRecord[]> {
    return this.repo.listRecords(department, status);
  }

  getRecord(id: string): Promise<InboxRecord | null> {
    return this.repo.getRecord(id);
  }

  async departments() {
    const records = await this.repo.listRecords();
    return DEPARTMENT_IDS.map((id) => ({
      id,
      name: DEPARTMENT_NAMES[id],
      pending: records.filter((r) => r.department === id && r.status === "pending_review").length,
      confirmed: records.filter((r) => r.department === id && r.status === "confirmed").length,
      needsFollowUp: records.filter((r) => r.department === id && r.status === "needs_follow_up").length,
    }));
  }

  async stats() {
    const records = await this.repo.listRecords();
    const byStatus = (status: string) =>
      records.filter((r) => r.status === status).length;
    return {
      total: records.length,
      pending: byStatus("pending_review"),
      confirmed: byStatus("confirmed"),
      rejected: byStatus("rejected"),
      needsFollowUp: byStatus("needs_follow_up"),
      byDepartment: DEPARTMENT_IDS.map((id) => ({
        id,
        name: DEPARTMENT_NAMES[id],
        count: records.filter((r) => r.department === id).length,
      })),
      avgConfidence:
        records.length === 0
          ? 0
          : Number(
              (
                records.reduce((sum, r) => sum + r.confidence, 0) /
                records.length
              ).toFixed(3),
            ),
    };
  }
}
