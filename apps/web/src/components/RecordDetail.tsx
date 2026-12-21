"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  formatDateTime, formatPkrRaw, formatPkrShort, humanizeField, relativeTime,
} from "@/lib/format";
import {
  FIELD_LABELS, FIELD_ORDER, LONG_FIELDS, MONEY_FIELDS, NUMERIC_FIELDS,
  type AuditEntry, type InboxRecord, type RecordFields,
} from "@/lib/types";
import {
  ConfidenceMeter, DeptChip, EmptyState, Skeleton, StatusPill,
  btnGhost, btnPrimary, cardCls, inputCls,
} from "./bits";
import {
  IconAlert, IconCheck, IconFile, IconHelp, IconMessage, IconMic, IconImage,
  IconSend, IconShield, IconSpinner, IconType, IconWrench, IconX,
} from "./icons";

type Draft = Record<string, string>;

function toDraft(fields: RecordFields): Draft {
  const d: Draft = {};
  for (const [k, v] of Object.entries(fields || {})) {
    if (v !== undefined && v !== null) d[k] = String(v);
  }
  return d;
}
function fromDraft(draft: Draft): RecordFields {
  const out: RecordFields = {};
  for (const [k, v] of Object.entries(draft)) {
    const trimmed = v.trim();
    if (!trimmed) continue;
    out[k] = NUMERIC_FIELDS.has(k) ? Number(trimmed.replace(/,/g, "")) : trimmed;
  }
  return out;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function Section({ title, icon, children, aside }: {
  title: string; icon?: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode;
}) {
  return (
    <section className="border-t border-zinc-200 px-5 py-5 first:border-t-0 dark:border-zinc-800">
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400">
          {icon && <span className="text-zinc-400">{icon}</span>}{title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export default function RecordDetail({
  record, loading, audit, onSave, onConfirm, onReject, onFollowUp, onReply,
}: {
  record: InboxRecord | null;
  loading: boolean;
  audit: AuditEntry[];
  onSave: (fields: RecordFields) => Promise<void>;
  onConfirm: (fields: RecordFields | null) => Promise<void>;
  onReject: () => Promise<void>;
  onFollowUp: (question: string) => Promise<void>;
  onReply: (answer: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Draft>({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [armConfirm, setArmConfirm] = useState(false);
  const [armReject, setArmReject] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const syncedFor = useRef<string>("");

  useEffect(() => {
    if (!record) return;
    const key = `${record.id}:${record.updatedAt}`;
    if (syncedFor.current !== key && (!dirty || syncedFor.current.split(":")[0] !== record.id)) {
      setDraft(toDraft(record.fields));
      setDirty(false);
      setArmConfirm(false);
      setArmReject(false);
      syncedFor.current = key;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record?.id, record?.updatedAt]);

  const missingSet = useMemo(
    () => new Set((record?.missingFields || []).map(norm)),
    [record?.missingFields],
  );

  if (loading && !record) {
    return (
      <div className={`${cardCls} space-y-4 p-6`} aria-label="Loading record">
        <Skeleton className="h-6 w-2/3" /><Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <div className="grid grid-cols-2 gap-4 pt-2">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
        </div>
      </div>
    );
  }
  if (!record) {
    return (
      <div className={cardCls}>
        <EmptyState
          icon={<IconMessage className="h-6 w-6" />}
          title="Select a record to review"
          body="The original message, extracted fields, agent tool trace and follow-up thread will appear here. Nothing is saved until you confirm it."
        />
      </div>
    );
  }

  const finalised = record.status === "confirmed" || record.status === "rejected";
  const needsFollowUp = record.status === "needs_follow_up";
  const extraKeys = Object.keys(record.fields || {}).filter((k) => !FIELD_ORDER.includes(k));
  const fieldKeys = [...FIELD_ORDER, ...extraKeys];
  const msg = record.message;
  const channelIcon =
    msg?.channel?.toLowerCase().includes("voice") || msg?.transcript ? <IconMic className="h-3.5 w-3.5" />
    : msg?.channel?.toLowerCase().includes("image") || msg?.ocrText ? <IconImage className="h-3.5 w-3.5" />
    : <IconType className="h-3.5 w-3.5" />;

  async function run(name: string, fn: () => Promise<void>, after?: () => void) {
    setBusy(name);
    try {
      await fn();
      after?.();
    } catch {
      /* parent surfaces the error as a toast */
    } finally {
      setBusy(null);
    }
  }

  const confirmNeedsArm = needsFollowUp || record.injectionSuspected;

  return (
    <article className={`${cardCls} animate-fade-up overflow-hidden`} aria-label="Record detail">
      {/* Header */}
      <header className="px-5 pb-5 pt-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <DeptChip department={record.department} name={record.departmentName} />
          <StatusPill status={record.status} />
          {record.injectionSuspected && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/25 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/25">
              <IconShield className="h-3 w-3" /> Injection suspected
            </span>
          )}
          <span className="ml-auto flex items-center gap-2 text-xs text-zinc-400">
            <span title={formatDateTime(record.createdAt)}>{relativeTime(record.createdAt)}</span>
            <ConfidenceMeter value={record.confidence} />
          </span>
        </div>
        <h2 className="mt-3 text-xl font-semibold leading-snug tracking-tight">{record.title}</h2>
        {record.summary && (
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">{record.summary}</p>
        )}
        <p className="mt-2.5 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">Record {record.id}</p>

        {record.injectionSuspected && (
          <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-900 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-100">
            <IconShield className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">
              <span className="font-semibold">Possible prompt injection in this message.</span>{" "}
              The agent treated the message as data only and did not follow instructions inside it.
              Review the original text carefully before confirming.
            </p>
          </div>
        )}
        {needsFollowUp && (
          <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-orange-200 bg-orange-50 px-3.5 py-3 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-400/10 dark:text-orange-100">
            <IconHelp className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">
              <span className="font-semibold">Information is missing, so the agent asked instead of guessing.</span>{" "}
              Answer the follow-up below, or fill the highlighted fields yourself — then you can confirm.
              Confirming now is possible, but the record may be incomplete.
            </p>
          </div>
        )}
        {finalised && (
          <div className={`mt-4 rounded-lg border px-3.5 py-3 text-sm ${record.status === "confirmed"
            ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-100"
            : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300"}`}>
            This record was <span className="font-semibold">{record.status}</span> by staff
            {record.updatedAt ? <> · {formatDateTime(record.updatedAt)}</> : null}. Fields are read-only.
          </div>
        )}
      </header>

      {/* Original message */}
      <Section title="Original message" icon={<IconMessage className="h-4 w-4" />}
        aside={msg && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-2 py-1 text-xs font-medium capitalize text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {channelIcon}{msg.channel || "text"}
            {msg.receivedAt && <span className="font-normal normal-case text-zinc-400">· {formatDateTime(msg.receivedAt)}</span>}
          </span>
        )}>
        <div className="space-y-3">
          {msg?.rawText && (
            <blockquote className="whitespace-pre-wrap rounded-lg border border-zinc-200 bg-stone-50 px-4 py-3.5 text-sm leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-100">
              {msg.rawText}
            </blockquote>
          )}
          {msg?.transcript && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-400"><IconMic className="h-3.5 w-3.5" /> Voice transcript</p>
              <blockquote className="whitespace-pre-wrap rounded-lg border border-zinc-200 bg-stone-50 px-4 py-3.5 text-sm leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-100">
                {msg.transcript}
              </blockquote>
            </div>
          )}
          {msg?.ocrText && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-400"><IconImage className="h-3.5 w-3.5" /> Image OCR</p>
              <blockquote className="whitespace-pre-wrap rounded-lg border border-zinc-200 bg-stone-50 px-4 py-3.5 font-mono text-[13px] leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-100">
                {msg.ocrText}
              </blockquote>
            </div>
          )}
          {msg?.fileName && (
            <p className="flex items-center gap-1.5 text-xs text-zinc-400"><IconFile className="h-3.5 w-3.5" /> Attachment: <span className="font-mono">{msg.fileName}</span></p>
          )}
          {!msg?.rawText && !msg?.transcript && !msg?.ocrText && (
            <p className="text-sm text-zinc-400">No message text stored for this record.</p>
          )}
        </div>
      </Section>

      {/* Editable fields */}
      <Section title="Extracted fields — review & fix" icon={<IconCheck className="h-4 w-4" />}
        aside={dirty && !finalised ? <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Unsaved changes</span> : undefined}>
        {record.missingFields?.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-orange-800 dark:text-orange-300">Missing:</span>
            {record.missingFields.map((m) => (
              <span key={m} className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-medium text-orange-900 ring-1 ring-inset ring-orange-600/20 dark:bg-orange-400/15 dark:text-orange-200">
                {FIELD_LABELS[m] || humanizeField(m)}
              </span>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fieldKeys.map((key) => {
            const missing = missingSet.has(norm(key)) || missingSet.has(norm(FIELD_LABELS[key] || key));
            const value = draft[key] ?? "";
            const numericValue = value ? Number(value.replace(/,/g, "")) : NaN;
            const long = LONG_FIELDS.has(key);
            return (
              <div key={key} className={long ? "sm:col-span-2" : ""}>
                <label htmlFor={`field-${key}`} className="mb-1.5 flex items-center gap-2 text-[13px] font-medium text-zinc-700 dark:text-zinc-300">
                  {FIELD_LABELS[key] || humanizeField(key)}
                  {missing && (
                    <span className="inline-flex items-center gap-1 rounded bg-orange-100 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-orange-800 dark:bg-orange-400/15 dark:text-orange-300">
                      <IconAlert className="h-2.5 w-2.5" /> Missing
                    </span>
                  )}
                </label>
                {long ? (
                  <textarea id={`field-${key}`} rows={2} value={value} disabled={finalised}
                    onChange={(e) => { setDraft({ ...draft, [key]: e.target.value }); setDirty(true); }}
                    className={`${inputCls} resize-y disabled:opacity-60 ${missing ? "border-orange-300 bg-orange-50/50 dark:border-orange-400/40 dark:bg-orange-400/5" : ""}`}
                    placeholder="—" />
                ) : (
                  <input id={`field-${key}`}
                    type={NUMERIC_FIELDS.has(key) ? "number" : key === "dueDate" ? "date" : key === "phone" ? "tel" : "text"}
                    inputMode={NUMERIC_FIELDS.has(key) ? "numeric" : undefined}
                    value={key === "dueDate" ? value.slice(0, 10) : value} disabled={finalised}
                    onChange={(e) => { setDraft({ ...draft, [key]: e.target.value }); setDirty(true); }}
                    className={`${inputCls} disabled:opacity-60 ${missing ? "border-orange-300 bg-orange-50/50 dark:border-orange-400/40 dark:bg-orange-400/5" : ""}`}
                    placeholder="—" />
                )}
                {MONEY_FIELDS.has(key) && !Number.isNaN(numericValue) && numericValue > 0 && (
                  <p className="mt-1 text-xs text-zinc-400">
                    {formatPkrShort(numericValue)} <span className="text-zinc-300 dark:text-zinc-600">·</span> {formatPkrRaw(numericValue)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      {/* Follow-up */}
      <Section title="Follow-up" icon={<IconHelp className="h-4 w-4" />}>
        {record.followUpQuestion && (
          <div className="mb-4 rounded-lg border border-orange-200 bg-orange-50 px-4 py-3.5 dark:border-orange-400/20 dark:bg-orange-400/10">
            <p className="text-xs font-semibold uppercase tracking-wide text-orange-700 dark:text-orange-300">Agent asked</p>
            <p className="mt-1 text-sm leading-relaxed text-orange-950 dark:text-orange-50">{record.followUpQuestion}</p>
            {!finalised && (
              <div className="mt-3.5">
                <label htmlFor="followup-answer" className="mb-1.5 block text-[13px] font-medium text-zinc-700 dark:text-zinc-200">
                  Reply with the missing detail
                </label>
                <textarea id="followup-answer" rows={2} value={answer} onChange={(e) => setAnswer(e.target.value)}
                  className={`${inputCls} resize-y`} placeholder="e.g. Plot 214, Block D — confirmed by the customer on call." />
                <button disabled={!answer.trim() || busy !== null}
                  onClick={() => void run("reply", () => onReply(answer.trim()), () => setAnswer(""))}
                  className={`${btnPrimary} mt-2.5`}>
                  {busy === "reply" ? <IconSpinner /> : <IconSend className="h-4 w-4" />} Send reply & re-check
                </button>
              </div>
            )}
          </div>
        )}

        {record.followUps?.length > 0 && (
          <ol className="mb-4 space-y-3">
            {record.followUps.map((f) => (
              <li key={f.id} className="rounded-lg border border-zinc-200 px-4 py-3 dark:border-zinc-800">
                <p className="text-sm leading-relaxed"><span className="font-semibold">Q:</span> {f.question}</p>
                {f.answer && <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300"><span className="font-semibold text-zinc-800 dark:text-zinc-100">A:</span> {f.answer}</p>}
                <p className="mt-2 text-xs text-zinc-400">{f.askedBy} · {formatDateTime(f.at)}</p>
              </li>
            ))}
          </ol>
        )}

        {!finalised && (
          <div>
            <label htmlFor="followup-question" className="mb-1.5 block text-[13px] font-medium text-zinc-700 dark:text-zinc-300">
              Ask a follow-up question instead of guessing
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id="followup-question" value={question} onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && question.trim()) void run("ask", () => onFollowUp(question.trim()), () => setQuestion("")); }}
                className={inputCls} placeholder="e.g. Please confirm the plot number and block." />
              <button disabled={!question.trim() || busy !== null}
                onClick={() => void run("ask", () => onFollowUp(question.trim()), () => setQuestion(""))}
                className={`${btnGhost} shrink-0`}>
                {busy === "ask" ? <IconSpinner /> : <IconSend className="h-4 w-4" />} Ask
              </button>
            </div>
          </div>
        )}
        {finalised && !record.followUpQuestion && !record.followUps?.length && (
          <p className="text-sm text-zinc-400">No follow-up was needed for this record.</p>
        )}
      </Section>

      {/* Tool trace */}
      <Section title="Agent tool trace" icon={<IconWrench className="h-4 w-4" />}
        aside={<span className="text-xs text-zinc-400">{record.toolCalls?.length || 0} lookup{(record.toolCalls?.length || 0) === 1 ? "" : "s"} before drafting</span>}>
        {record.toolCalls?.length ? (
          <ol className="relative space-y-0 border-l border-zinc-200 pl-0 dark:border-zinc-800">
            {record.toolCalls.map((t, i) => (
              <li key={i} className="relative pb-4 pl-6 last:pb-0">
                <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-teal-600 dark:border-zinc-900 dark:bg-teal-400" />
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs font-medium text-teal-800 dark:bg-zinc-800 dark:text-teal-300">{t.tool}</code>
                  <span className="text-xs text-zinc-400">{formatDateTime(t.at)}</span>
                </div>
                {t.args !== undefined && t.args !== null && Object.keys(t.args as object).length > 0 && (
                  <pre className="mt-1.5 overflow-x-auto rounded-lg bg-zinc-50 px-3 py-2 font-mono text-[11px] leading-relaxed text-zinc-500 dark:bg-zinc-800/60 dark:text-zinc-400">
                    {JSON.stringify(t.args, null, 2)}
                  </pre>
                )}
                {t.resultSummary && (
                  <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">{t.resultSummary}</p>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-zinc-400">No tool lookups were recorded for this draft.</p>
        )}
      </Section>

      {/* Audit for this record */}
      {audit.length > 0 && (
        <Section title="Audit — this record" icon={<IconFile className="h-4 w-4" />}>
          <ul className="space-y-2.5">
            {audit.map((a, i) => (
              <li key={a.id || i} className="flex flex-wrap items-baseline gap-x-2.5 text-sm">
                <span className="font-medium capitalize">{String(a.action || "event").replace(/_/g, " ")}</span>
                {(a.actor || a.user) && <span className="text-zinc-500 dark:text-zinc-400">by {String(a.actor || a.user)}</span>}
                {(a.detail || a.details || a.message) && (
                  <span className="w-full text-[13px] text-zinc-500 dark:text-zinc-400">{String(a.detail || a.details || a.message)}</span>
                )}
                <span className="ml-auto text-xs text-zinc-400">{formatDateTime(a.createdAt || a.at)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Actions */}
      {!finalised && (
        <footer className="sticky bottom-0 border-t border-zinc-200 bg-white/95 px-5 py-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
          {armConfirm && confirmNeedsArm && (
            <p role="alert" className="mb-3 flex items-start gap-2 text-sm text-orange-800 dark:text-orange-300">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              {record.injectionSuspected
                ? "This message may contain an injection attempt. Confirm only if you have verified the fields yourself."
                : "This record still needs follow-up. Confirming saves it as-is, possibly incomplete."}
            </p>
          )}
          {armReject && (
            <p role="alert" className="mb-3 text-sm text-rose-700 dark:text-rose-300">
              Rejecting closes this draft without saving it as a confirmed record.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              disabled={busy !== null}
              onClick={() => {
                if (confirmNeedsArm && !armConfirm) { setArmConfirm(true); setArmReject(false); return; }
                void run("confirm", () => onConfirm(dirty ? fromDraft(draft) : null), () => { setDirty(false); setArmConfirm(false); });
              }}
              className={btnPrimary}>
              {busy === "confirm" ? <IconSpinner /> : <IconCheck className="h-4 w-4" />}
              {armConfirm && confirmNeedsArm ? "Confirm anyway" : dirty ? "Save & confirm record" : "Confirm record"}
            </button>
            <button disabled={!dirty || busy !== null}
              onClick={() => void run("save", () => onSave(fromDraft(draft)), () => setDirty(false))}
              className={btnGhost}>
              {busy === "save" ? <IconSpinner /> : null} Save changes
            </button>
            <button
              disabled={busy !== null}
              onClick={() => {
                if (!armReject) { setArmReject(true); setArmConfirm(false); return; }
                void run("reject", onReject, () => setArmReject(false));
              }}
              className="ml-auto inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose-500/30 disabled:opacity-50 dark:border-rose-400/25 dark:bg-zinc-900 dark:text-rose-300 dark:hover:bg-rose-400/10">
              {busy === "reject" ? <IconSpinner /> : <IconX className="h-4 w-4" />}
              {armReject ? "Reject this draft?" : "Reject"}
            </button>
          </div>
          <p className="mt-2.5 text-xs text-zinc-400 dark:text-zinc-500">
            Nothing is saved as a confirmed record until you confirm it here.
          </p>
        </footer>
      )}
    </article>
  );
}
