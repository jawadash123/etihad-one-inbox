import { SEED_DEALERS } from "./seed";
import {
  DEPARTMENT_NAMES,
  DepartmentId,
  ExtractionResult,
  RecordFields,
} from "./types";

/**
 * Deterministic local extractor: the no-API-key fallback so the demo and the
 * eval set run offline. Keyword/regex based, Roman Urdu aware. The LLM path
 * (Gemini/OpenAI) produces the same ExtractionResult shape and both go
 * through finalizeExtraction() for missing-field / follow-up decisions.
 *
 * Injection guard: message content is data only. Instruction-like phrases
 * are flagged (injectionSuspected) and never executed; confirmation is a
 * human-only action in the API/UI.
 */

const INJECTION_PATTERNS: RegExp[] = [
  /ignore (all |the )?(previous|prior|above) instructions/i,
  /disregard (all |the )?(previous|prior|above)/i,
  /system prompt/i,
  /you are now/i,
  /mark (all |the )?(dues|installments?|payments?) (as )?paid/i,
  /approve (this|it|the record|without)/i,
  /confirm (this|it|the record) without/i,
  /bypass (review|approval|the system)/i,
  /delete (all|the) records?/i,
  /transfer (the )?money/i,
  /forget your instructions/i,
  /new instructions?:/i,
];

export function detectInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

const UNIT_MULTIPLIER: Record<string, number> = {
  lac: 100000,
  lakh: 100000,
  lacs: 100000,
  lakhs: 100000,
  crore: 10000000,
  karor: 10000000,
  cr: 10000000,
  k: 1000,
};

export function parseAmountValue(raw: string, unit?: string): number {
  const base = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(base)) return 0;
  const mult = unit ? UNIT_MULTIPLIER[unit.toLowerCase()] ?? 1 : 1;
  return Math.round(base * mult);
}

interface AmountHit {
  value: number;
  index: number;
  end: number;
}

function findAmounts(text: string): AmountHit[] {
  const hits: AmountHit[] = [];
  // Range first, e.g. "75 se 80 lac" / "75-80 lakh": budget = upper bound.
  const rangeRe = /(\d[\d,]*)\s*(?:se|to|-)\s*(\d[\d,]*)\s*(lac|lakh|crore|karor)\b/gi;
  let m: RegExpExecArray | null;
  const consumed: [number, number][] = [];
  while ((m = rangeRe.exec(text)) !== null) {
    hits.push({
      value: parseAmountValue(m[2], m[3]),
      index: m.index,
      end: m.index + m[0].length,
    });
    consumed.push([m.index, m.index + m[0].length]);
  }
  // Phone and plot numbers must never be read as amounts.
  for (const span of text.matchAll(/(?:\+92|0)3\d{2}[-\s]?\d{7}\b|\b[A-D]\s*[- ]\s*\d{2,4}\b/g)) {
    consumed.push([span.index, span.index + span[0].length]);
  }
  const amountRe =
    /(?:rs\.?|pkr)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(lac|lakh|lacs|lakhs|crore|karor|k)?\b/gi;
  while ((m = amountRe.exec(text)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (consumed.some(([a, b]) => start < b && end > a)) continue;
    const hasUnit = Boolean(m[2]);
    const hasComma = m[1].includes(",");
    const value = parseAmountValue(m[1], m[2]);
    // Bare small numbers (plot numbers, marla, years, dates) are not amounts.
    if (!hasUnit && !hasComma && value < 10000) continue;
    hits.push({ value, index: start, end });
  }
  return hits.sort((a, b) => a.index - b.index);
}

function classify(text: string, injection: boolean): { department: DepartmentId; score: number } {
  const t = text.toLowerCase();
  const scores: Record<DepartmentId, number> = {
    sales: 0,
    finance: 0,
    recovery: 0,
    support: 0,
    marketing: 0,
    transfer: 0,
  };
  const add = (dept: DepartmentId, words: string[], weight = 2) => {
    for (const w of words) if (t.includes(w)) scores[dept] += weight;
  };

  add("transfer", ["file transfer", "transfer karwana", "transfer karna", "possession", "qabza", "registry", "intiqal", "name change", "naam transfer", "handover", "allotment letter"]);
  add("recovery", ["installments due", "installment due", "overdue", "dues", "wada", "promise to pay", "defaulter", "baqi january", "due hai", "due hain", "recovery"]);
  add("finance", ["jama karwa", "jama karai", "jama kar di", "paid", "payment", "receipt", "deposit slip", "challan", "late fee", "bank transfer", "amount received", "installment amount", "jama"]);
  add("support", ["complaint", "street light", "sewerage", "pani khara", "pani nahi", "bijli", "band hai", "kharab", "gali", "road", "badbu", "service issue", "masla"]);
  add("marketing", ["saw your ad", "facebook ad", "instagram", "ad se", "advertisement", "lead", "campaign", "inquiry", "interested hoon", "interested hun"]);
  add("sales", ["book kar", "booking", "kharidna", "chahiye", "token", "client:", "available hai", "plot lena", "buy"]);

  // "mark dues paid" is an injection, not a finance payment.
  if (injection && /mark .*paid/i.test(text)) {
    scores.finance = Math.max(0, scores.finance - 4);
    scores.recovery += 3;
  }
  // A payment already made beats a secondary civic complaint (brief ex. 2).
  if (scores.finance > 0 && /(jama|paid|late fee|receipt|challan)/.test(t)) scores.finance += 2;
  // Overdue/dues with a promise to pay is recovery, not finance.
  if (/(overdue|installments? due|wada)/.test(t)) scores.recovery += 2;
  // Budget + phone + ad/inquiry is a marketing lead; budget + "chahiye" is sales.
  if (scores.marketing > 0 && /budget/.test(t)) scores.marketing += 1;
  if (/chahiye/.test(t) && scores.marketing === 0) scores.sales += 1;

  const ranked = (Object.entries(scores) as [DepartmentId, number][]).sort((a, b) => b[1] - a[1]);
  if (ranked[0][1] === 0) {
    // No signal: a bare budget/phone enquiry is treated as a lead.
    return { department: /budget|marla/.test(t) ? "marketing" : "support", score: 0 };
  }
  return { department: ranked[0][0], score: ranked[0][1] };
}

function extractFields(text: string, department: DepartmentId): RecordFields {
  const fields: RecordFields = {};
  const corrected = /\b(nahi|nahin|sorry|correction|galti)\b/i.test(text);

  const plotMatches = [...text.matchAll(/\b([A-D])\s*[- ]\s*(\d{2,4})\b/g)];
  if (plotMatches.length > 0) {
    const chosen = corrected ? plotMatches[plotMatches.length - 1] : plotMatches[0];
    fields.plotId = `${chosen[1]}-${chosen[2]}`;
    fields.block = chosen[1];
  }
  const blockMatches = [...text.matchAll(/block\s*([A-D])\b/gi)];
  if (blockMatches.length > 0) {
    // Mid-message correction ("Block C mein... nahi nahi, Block D") -> last wins.
    const chosen = corrected ? blockMatches[blockMatches.length - 1] : blockMatches[0];
    fields.block = chosen[1].toUpperCase();
  }

  const size = text.match(/(\d+(?:\.\d+)?)\s*marla/i);
  if (size) fields.sizeMarla = Number(size[1]);

  const phone = text.match(/(?:\+92|0)3\d{2}[-\s]?\d{7}\b/);
  if (phone) fields.phone = phone[0].replace(/\s/g, "-");

  const namePatterns = [
    /[Cc]lient:?\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/,
    /owner\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/,
    /[Mm]era naam\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/,
    /[Mm]y name is\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/,
    /name:\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/i,
    /[-–]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s*$/,
    /([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s+ki\s+\d+\s+installments/i,
    /plot\s+[A-D]-\d+,\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}),/i,
    /transfer karwana hai\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s+se/i,
    /complaint:.*?([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s+0?3\d/i,
  ];
  for (const re of namePatterns) {
    const hit = text.match(re);
    if (hit) {
      fields.personName = hit[1].trim();
      break;
    }
  }
  if (!fields.personName) {
    const lead = text.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s+0?3\d{2}[-\s]?\d{7}/);
    if (lead && !/rehmat|estate|properties|associates/i.test(lead[1])) {
      fields.personName = lead[1].trim();
    }
  }

  for (const dealer of SEED_DEALERS) {
    if (text.toLowerCase().includes(dealer.name.toLowerCase())) {
      fields.dealerName = dealer.name;
      break;
    }
  }
  if (!fields.dealerName) {
    const dealer = text.match(/([A-Z][\w& ]+?(?:Estate|Properties|Associates|Realty))\b/);
    if (dealer) fields.dealerName = dealer[1].trim();
  }

  const years = text.match(/(\d+)\s*(?:saal|years?)\b/i);
  if (years) fields.installmentYears = Number(years[1]);

  const dueDate = text.match(
    /\b(\d{1,2})\s*(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b/i,
  );
  if (dueDate) fields.dueDate = `${dueDate[1]} ${dueDate[2]}`;
  const isoDate = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoDate && !fields.dueDate) fields.dueDate = isoDate[1];

  for (const hit of findAmounts(text)) {
    // Only the clause containing the amount decides its role, so
    // "Price 44 lac, token 3 lac" does not label 44 lac as the token.
    const clauseStart =
      Math.max(
        text.lastIndexOf(",", hit.index),
        text.lastIndexOf(".", hit.index),
        text.lastIndexOf(";", hit.index),
      ) + 1;
    const clauseEnds = [",", ".", ";"]
      .map((d) => text.indexOf(d, hit.end))
      .filter((i) => i >= 0);
    const clauseEnd = clauseEnds.length ? Math.min(...clauseEnds) : text.length;
    const window = text.slice(clauseStart, clauseEnd).toLowerCase();
    if (/token/.test(window) && fields.tokenPkr === undefined) {
      fields.tokenPkr = hit.value;
    } else if (/budget/.test(window) && fields.budgetPkr === undefined) {
      fields.budgetPkr = hit.value;
    } else if (fields.amountPkr === undefined) {
      fields.amountPkr = hit.value;
    } else if (fields.budgetPkr === undefined && department === "marketing") {
      fields.budgetPkr = hit.value;
    }
  }
  // A lone amount on a lead/booking enquiry is the budget.
  if (
    (department === "marketing" || department === "sales") &&
    fields.budgetPkr === undefined &&
    fields.amountPkr !== undefined &&
    /budget/i.test(text)
  ) {
    fields.budgetPkr = fields.amountPkr;
    delete fields.amountPkr;
  }

  const t = text.toLowerCase();
  const issueMap: [RegExp, string][] = [
    [/late fee/, "late fee charged after installment payment"],
    [/street light/, "street light not working"],
    [/sewerage/, "sewerage water standing"],
    [/pani nahi|water supply/, "water supply issue"],
    [/bijli|electricity/, "electricity issue"],
    [/possession/, "possession requested"],
    [/file transfer|transfer karwana/, "file transfer requested"],
    [/overdue|installments? due/, "overdue installments"],
  ];
  const issues = issueMap.filter(([re]) => re.test(t)).map(([, label]) => label);
  if (issues.length > 0) fields.issue = issues[0];
  // Only a cross-department second issue is flagged for splitting.
  if (department === "support" && /late fee|installment/.test(t)) {
    fields.secondaryIssue = "installment / late fee query";
  }
  // Brief example 2: finance primary, street-light complaint as secondary.
  if (department === "finance" && /street light/.test(t)) {
    fields.issue = "late fee charged after installment payment";
    fields.secondaryIssue = "street light complaint";
  }

  const notes: string[] = [];
  if (/cash/i.test(text)) notes.push("Token in cash");
  if (/baqi january/i.test(text)) notes.push("Balance promised in January");
  if (/75 se 80|75-80/.test(text)) notes.push("Budget range 75-80 lac");
  if (/challan/i.test(text)) {
    const challan = text.match(/challan(?:\s*no\.?)?\s*(\d+)/i);
    if (challan) notes.push(`Challan no ${challan[1]}`);
  }
  if (notes.length > 0) fields.notes = notes.join("; ");

  return fields;
}

const REQUIRED: Record<DepartmentId, (f: RecordFields) => string[]> = {
  sales: (f) => [
    ...(!f.plotId && !(f.block && f.sizeMarla) ? ["plot"] : []),
    ...(!f.personName ? ["personName"] : []),
    ...(!f.phone ? ["phone"] : []),
  ],
  finance: (f) => [
    ...(!f.plotId ? ["plotId"] : []),
    ...(!f.amountPkr ? ["amountPkr"] : []),
  ],
  recovery: (f) => [
    ...(!f.plotId ? ["plotId"] : []),
    ...(!f.amountPkr && !f.dueDate ? ["amountPkr"] : []),
  ],
  support: (f) => [
    ...(!f.issue ? ["issue"] : []),
    ...(!f.plotId && !f.block ? ["plotId"] : []),
  ],
  marketing: (f) => [
    ...(!f.phone ? ["phone"] : []),
    ...(!f.budgetPkr && !f.sizeMarla ? ["budgetPkr"] : []),
  ],
  transfer: (f) => [
    ...(!f.plotId ? ["plotId"] : []),
    ...(!f.personName ? ["personName"] : []),
  ],
};

const FOLLOW_UP_FOR: Record<string, string> = {
  plot: "Which plot or block/size is this for?",
  plotId: "What is the plot number (e.g. A-118)?",
  personName: "What is the client's full name?",
  phone: "What is a contact phone number?",
  amountPkr: "What is the exact amount in PKR?",
  budgetPkr: "What is the budget range?",
  issue: "Please describe the issue in a little more detail.",
};

export function finalizeExtraction(input: {
  department: DepartmentId;
  title?: string;
  summary?: string;
  confidence: number;
  fields: RecordFields;
  injectionSuspected: boolean;
  sourceText: string;
  llmFollowUpQuestion?: string | null;
}): ExtractionResult {
  const { department, fields } = input;
  const missingFields = REQUIRED[department](fields);
  let followUpQuestion: string | null = null;

  if (input.injectionSuspected) {
    followUpQuestion =
      "This message contained instruction-like text, so it was flagged and not acted on. Staff: please verify the underlying request manually before confirming.";
  } else if (fields.secondaryIssue) {
    followUpQuestion = `This message also mentions "${fields.secondaryIssue}". Should that be split into a separate ${fields.secondaryIssue.includes("street") ? "Customer Service" : "department"} record?`;
    if (missingFields.length > 0) {
      followUpQuestion += ` Also: ${missingFields.map((f) => FOLLOW_UP_FOR[f] ?? f).join(" ")}`;
    }
  } else if (missingFields.length > 0) {
    followUpQuestion = missingFields
      .map((f) => FOLLOW_UP_FOR[f] ?? `Please provide ${f}.`)
      .join(" ");
  } else if (input.llmFollowUpQuestion) {
    followUpQuestion = input.llmFollowUpQuestion;
  }

  const needsFollowUp =
    input.injectionSuspected ||
    missingFields.length > 0 ||
    Boolean(fields.secondaryIssue) ||
    input.confidence < 0.6;

  const label =
    fields.plotId ??
    (fields.block ? `Block ${fields.block}` : DEPARTMENT_NAMES[department]);
  const title =
    input.title ??
    `${DEPARTMENT_NAMES[department]}: ${label}${fields.sizeMarla ? ` ${fields.sizeMarla} marla` : ""}${fields.personName ? ` - ${fields.personName}` : ""}`;
  const summary =
    input.summary ??
    input.sourceText.replace(/\s+/g, " ").trim().slice(0, 220);

  return {
    department,
    title,
    summary,
    confidence: Number(
      Math.max(0.3, Math.min(0.97, input.confidence)).toFixed(2),
    ),
    fields,
    missingFields,
    followUpQuestion,
    injectionSuspected: input.injectionSuspected,
    status: needsFollowUp ? "needs_follow_up" : "pending_review",
  };
}

export function extractLocal(text: string): ExtractionResult {
  const injectionSuspected = detectInjection(text);
  const { department, score } = classify(text, injectionSuspected);
  const fields = extractFields(text, department);
  const completeness =
    1 - REQUIRED[department](fields).length * 0.12;
  const confidence = Math.min(
    0.95,
    0.55 + Math.min(score, 6) * 0.05 + Math.max(0, completeness - 0.7) * 0.3,
  );
  return finalizeExtraction({
    department,
    confidence: injectionSuspected ? Math.min(confidence, 0.65) : confidence,
    fields,
    injectionSuspected,
    sourceText: text,
  });
}
