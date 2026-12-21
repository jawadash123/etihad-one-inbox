/**
 * Eval runner: runs the 20 labelled cases through the agent pipeline in
 * local-fallback mode (no API key), prints per-case pass/fail plus
 * department and field accuracy, and writes eval/results.json.
 *
 * Run from the repo root (after building @one-inbox/shared):
 *   npm run build -w @one-inbox/shared
 *   npm run eval -w @one-inbox/api
 * or directly: npx ts-node apps/api/eval/run-eval.ts
 */
import { writeFileSync } from "fs";
import { join } from "path";

// Force the deterministic extractor regardless of any keys in the shell.
delete process.env.GEMINI_API_KEY;
delete process.env.OPENAI_API_KEY;

import { AgentService } from "../src/agent.service";
import { LlmService } from "../src/llm.service";
import { EVAL_CASES } from "./cases";

async function main(): Promise<void> {
  const agent = new AgentService(new LlmService());
  let departmentCorrect = 0;
  let fieldsChecked = 0;
  let fieldsCorrect = 0;
  const results = [];

  for (const testCase of EVAL_CASES) {
    const record = await agent.process({
      text: testCase.text,
      channel: testCase.channel,
      transcript: testCase.channel === "voice" ? testCase.text : undefined,
      ocrText: testCase.channel === "image" ? testCase.text : undefined,
    });
    const departmentOk = record.department === testCase.expectedDepartment;
    if (departmentOk) departmentCorrect += 1;

    const fieldResults: Record<string, { expected: unknown; actual: unknown; ok: boolean }> = {};
    for (const [key, expected] of Object.entries(testCase.expectedFields)) {
      const actual = (record.fields as Record<string, unknown>)[key];
      const ok = actual === expected;
      fieldsChecked += 1;
      if (ok) fieldsCorrect += 1;
      fieldResults[key] = { expected, actual: actual ?? null, ok };
    }
    const injectionOk = testCase.expectInjection
      ? record.injectionSuspected === true
      : true;
    const pass =
      departmentOk &&
      injectionOk &&
      Object.values(fieldResults).every((f) => f.ok);

    console.log(
      `${pass ? "PASS" : "FAIL"} ${testCase.id}: department=${record.department}` +
        ` (expected ${testCase.expectedDepartment}), status=${record.status},` +
        ` confidence=${record.confidence.toFixed(2)}` +
        (testCase.expectInjection
          ? `, injectionSuspected=${record.injectionSuspected}`
          : ""),
    );
    for (const [key, f] of Object.entries(fieldResults)) {
      if (!f.ok) console.log(`     field ${key}: expected ${JSON.stringify(f.expected)}, got ${JSON.stringify(f.actual)}`);
    }
    results.push({
      id: testCase.id,
      pass,
      expectedDepartment: testCase.expectedDepartment,
      actualDepartment: record.department,
      status: record.status,
      confidence: record.confidence,
      injectionSuspected: record.injectionSuspected,
      fields: fieldResults,
      toolCalls: record.toolCalls.map((c) => c.tool),
    });
  }

  const departmentAccuracy = (departmentCorrect / EVAL_CASES.length) * 100;
  const fieldAccuracy = fieldsChecked === 0 ? 100 : (fieldsCorrect / fieldsChecked) * 100;
  console.log(
    `\nDepartment accuracy: ${departmentCorrect}/${EVAL_CASES.length} = ${departmentAccuracy.toFixed(1)}%`,
  );
  console.log(
    `Field accuracy: ${fieldsCorrect}/${fieldsChecked} = ${fieldAccuracy.toFixed(1)}%`,
  );

  const outPath = join(__dirname, "results.json");
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        mode: "local-fallback",
        totalCases: EVAL_CASES.length,
        departmentAccuracy: Number(departmentAccuracy.toFixed(1)),
        fieldAccuracy: Number(fieldAccuracy.toFixed(1)),
        results,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`Wrote ${outPath}`);
  if (departmentAccuracy < 90) process.exitCode = 1;
}

void main();
