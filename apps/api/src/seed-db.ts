import "reflect-metadata";
import { PrismaClient } from "@prisma/client";
import { AgentService } from "./agent.service";
import { LlmService } from "./llm.service";
import { PrismaRepository } from "./prisma-repository";
import { seedIfEmpty } from "./seed-database";

/**
 * Seed CLI: loads reference data (15 plots, owners, dealers, dues, 6
 * department users) and, on an empty database, the sample messages through
 * the real pipeline. Run after migrations:
 *   DATABASE_URL=postgresql://... npm run db:seed
 * Safe to re-run; existing records are left untouched.
 */
async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set; nothing to seed.");
    process.exitCode = 1;
    return;
  }
  const repo = new PrismaRepository(new PrismaClient());
  try {
    const agent = new AgentService(new LlmService(), repo.tools);
    const created = await seedIfEmpty(repo, agent);
    const total = await repo.countRecords();
    console.log(
      created > 0
        ? `Seeded reference data and ${created} sample records (${total} total).`
        : `Reference data upserted; database already has ${total} records, samples skipped.`,
    );
  } finally {
    await repo.close();
  }
}

void main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
