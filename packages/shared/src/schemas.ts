import { z } from "zod";
import { DEPARTMENT_IDS } from "./types";

export const departmentIdSchema = z.enum(DEPARTMENT_IDS);

export const recordFieldsSchema = z
  .object({
    plotId: z.string().min(1).optional(),
    block: z.string().min(1).max(2).optional(),
    sizeMarla: z.number().positive().max(200).optional(),
    personName: z.string().min(1).optional(),
    phone: z.string().min(7).optional(),
    amountPkr: z.number().nonnegative().optional(),
    budgetPkr: z.number().nonnegative().optional(),
    tokenPkr: z.number().nonnegative().optional(),
    installmentYears: z.number().positive().max(30).optional(),
    dealerName: z.string().min(1).optional(),
    dueDate: z.string().min(1).optional(),
    issue: z.string().min(1).optional(),
    secondaryIssue: z.string().min(1).optional(),
    notes: z.string().optional(),
  })
  .strict();

/** Per-department field schemas: same field pool, department-specific emphasis. */
export const salesFieldsSchema = recordFieldsSchema;
export const financeFieldsSchema = recordFieldsSchema;
export const recoveryFieldsSchema = recordFieldsSchema;
export const supportFieldsSchema = recordFieldsSchema;
export const marketingFieldsSchema = recordFieldsSchema;
export const transferFieldsSchema = recordFieldsSchema;

export const departmentFieldSchemas = {
  sales: salesFieldsSchema,
  finance: financeFieldsSchema,
  recovery: recoveryFieldsSchema,
  support: supportFieldsSchema,
  marketing: marketingFieldsSchema,
  transfer: transferFieldsSchema,
} as const;

/** Shape an LLM must return; validated before anything is drafted. */
export const extractionSchema = z.object({
  department: departmentIdSchema,
  title: z.string().min(1).max(160),
  summary: z.string().min(1).max(600),
  confidence: z.number().min(0).max(1),
  fields: recordFieldsSchema,
  followUpQuestion: z.string().nullable().optional(),
});

export type ExtractionPayload = z.infer<typeof extractionSchema>;

export const recordStatusSchema = z.enum([
  "pending_review",
  "needs_follow_up",
  "confirmed",
  "rejected",
]);
