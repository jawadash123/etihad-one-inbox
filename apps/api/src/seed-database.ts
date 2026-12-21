import { SEED_MESSAGES } from "@one-inbox/shared";
import { AgentService } from "./agent.service";
import { Repository } from "./repository";

/**
 * Seed reference data plus the sample messages, processed through the real
 * agent pipeline. Idempotent: reference data is upserted, and sample
 * messages are only loaded when the store has no records yet, so restarting
 * the API against Postgres never duplicates the demo inbox.
 * Returns how many sample records were created (0 when already seeded).
 */
export async function seedIfEmpty(
  repo: Repository,
  agent: AgentService,
): Promise<number> {
  await repo.ensureReferenceData();
  if ((await repo.countRecords()) > 0) return 0;

  let created = 0;
  const confirmable: string[] = [];
  for (const sample of SEED_MESSAGES) {
    const record = await agent.process({
      text: sample.text,
      channel: sample.channel,
      transcript: sample.channel === "voice" ? sample.text : undefined,
      ocrText: sample.channel === "image" ? sample.text : undefined,
    });
    await repo.saveRecord(record);
    created += 1;
    if (record.status === "pending_review" && confirmable.length < 2) {
      confirmable.push(record.id);
    }
  }
  // Confirm at most two seeded records so stats/audit show the full flow;
  // everything else stays pending for staff review in the demo.
  for (const id of confirmable) {
    const record = await repo.getRecord(id);
    if (!record) continue;
    record.status = "confirmed";
    record.updatedAt = new Date().toISOString();
    await repo.saveRecord(record);
    await repo.addAudit(
      "record.confirmed",
      record.id,
      "seed",
      `Seeded confirmed record: ${record.title}`,
    );
  }
  await repo.addAudit(
    "inbox.seeded",
    undefined,
    "system",
    `${created} sample messages processed through the agent pipeline`,
  );
  return created;
}
