"use client";
import { confidencePct } from "@/lib/format";
import type { RecordStatus } from "@/lib/types";
import { IconAlert, IconCheckCircle, IconX } from "./icons";

export const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.04)] outline-none transition placeholder:text-zinc-400 focus:border-teal-700 focus:ring-[3px] focus:ring-[var(--ring)] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-teal-400";

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white";
export const cardCls =
  "rounded-xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] dark:border-zinc-800 dark:bg-zinc-900";

export const DEPT_DOT: Record<string, string> = {
  sales: "bg-teal-600",
  finance: "bg-emerald-600",
  recovery: "bg-amber-600",
  support: "bg-rose-500",
  marketing: "bg-indigo-500",
  transfer: "bg-cyan-700",
};

export const STATUS_META: Record<
  RecordStatus,
  { label: string; cls: string; dot: string }
> = {
  pending_review: {
    label: "Pending review",
    cls: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20",
    dot: "bg-amber-500",
  },
  needs_follow_up: {
    label: "Needs follow-up",
    cls: "bg-orange-50 text-orange-800 ring-orange-600/25 dark:bg-orange-400/10 dark:text-orange-300 dark:ring-orange-400/20",
    dot: "bg-orange-500",
  },
  confirmed: {
    label: "Confirmed",
    cls: "bg-emerald-50 text-emerald-800 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20",
    dot: "bg-emerald-500",
  },
  rejected: {
    label: "Rejected",
    cls: "bg-zinc-100 text-zinc-600 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-500/20",
    dot: "bg-zinc-400",
  },
};

export function StatusPill({ status }: { status: RecordStatus }) {
  const m = STATUS_META[status] || STATUS_META.pending_review;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${m.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

export function DeptChip({ department, name }: { department: string; name: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700 ring-1 ring-inset ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700">
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DEPT_DOT[department] || "bg-zinc-400"}`} />
      <span className="truncate">{name}</span>
    </span>
  );
}

export function ConfidenceMeter({ value, showLabel = true }: { value: number; showLabel?: boolean }) {
  const pct = confidencePct(value);
  const color = pct >= 85 ? "bg-teal-600 dark:bg-teal-400" : pct >= 65 ? "bg-amber-500" : "bg-rose-500";
  return (
    <span className="inline-flex items-center gap-2" title={`Agent confidence ${pct}%`}>
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <span className={`block h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </span>
      {showLabel && <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">{pct}%</span>}
    </span>
  );
}

export function InjectionBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/25 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/25">
      <IconAlert className="h-3 w-3" /> Injection suspected
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-zinc-200/80 dark:bg-zinc-800 ${className}`} />;
}

export function EmptyState({
  icon, title, body, action,
}: {
  icon: React.ReactNode; title: string; body: string; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-400 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-zinc-700">
        {icon}
      </div>
      <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export interface Toast { id: number; kind: "success" | "error" | "info"; title: string; body?: string }

export function Toasts({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[80] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="animate-toast-in pointer-events-auto flex items-start gap-3 rounded-xl border border-zinc-200 bg-white p-3.5 shadow-lg shadow-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-900">
          <span className={t.kind === "success" ? "text-teal-600 dark:text-teal-400" : t.kind === "error" ? "text-rose-600 dark:text-rose-400" : "text-zinc-400"}>
            {t.kind === "error" ? <IconAlert className="h-5 w-5" /> : <IconCheckCircle className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{t.title}</p>
            {t.body && <p className="mt-0.5 break-words text-[13px] leading-snug text-zinc-500 dark:text-zinc-400">{t.body}</p>}
          </div>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="rounded p-0.5 text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200">
            <IconX className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "h-11 w-11 rounded-xl" : size === "sm" ? "h-7 w-7 rounded-lg" : "h-9 w-9 rounded-[10px]";
  const icon = size === "lg" ? "h-6 w-6" : size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span className={`flex shrink-0 items-center justify-center bg-teal-800 text-teal-50 shadow-sm dark:bg-teal-700 ${box}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={icon} aria-hidden="true">
        <path d="M22 12h-6l-2 3h-4l-2-3H2" />
        <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
      </svg>
    </span>
  );
}
