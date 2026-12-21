"use client";
import { formatPkrRaw, formatPkrShort, relativeTime, formatDateTime } from "@/lib/format";
import type { InboxRecord, RecordStatus } from "@/lib/types";
import { ConfidenceMeter, DeptChip, EmptyState, InjectionBadge, Skeleton, StatusPill, btnGhost } from "./bits";
import { IconBanknote, IconChevron, IconInbox, IconPhone, IconPlot, IconPlus, IconUser } from "./icons";

export type StatusFilter = "all" | RecordStatus;

function moneyOf(r: InboxRecord): number | undefined {
  return r.fields.amountPkr ?? r.fields.budgetPkr ?? r.fields.tokenPkr;
}

function RecordRow({
  record, selected, onSelect,
}: {
  record: InboxRecord; selected: boolean; onSelect: () => void;
}) {
  const money = moneyOf(record);
  const f = record.fields;
  return (
    <button onClick={onSelect} aria-pressed={selected}
      className={`group relative w-full px-4 py-3.5 text-left transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)] ${
        selected
          ? "bg-teal-700/[0.06] dark:bg-teal-400/[0.07]"
          : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
      }`}>
      {selected && <span className="absolute inset-y-0 left-0 w-[3px] bg-teal-700 dark:bg-teal-400" />}
      <div className="flex items-start justify-between gap-3">
        <p className={`min-w-0 flex-1 text-sm leading-snug ${selected ? "font-semibold text-zinc-900 dark:text-white" : "font-medium text-zinc-800 dark:text-zinc-100"}`}>
          {record.title || "Untitled record"}
        </p>
        <span className="shrink-0 pt-0.5 text-xs tabular-nums text-zinc-400" title={formatDateTime(record.createdAt)}>
          {relativeTime(record.createdAt)}
        </span>
      </div>
      {record.summary && (
        <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">{record.summary}</p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <DeptChip department={record.department} name={record.departmentName} />
        <StatusPill status={record.status} />
        {record.injectionSuspected && <InjectionBadge />}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
        {(f.plotId || f.block) && (
          <span className="inline-flex items-center gap-1">
            <IconPlot className="h-3.5 w-3.5 text-zinc-400" />
            {[f.plotId, f.block ? `Block ${f.block}` : null, f.sizeMarla ? `${f.sizeMarla} marla` : null].filter(Boolean).join(" · ")}
          </span>
        )}
        {f.personName && (
          <span className="inline-flex max-w-[160px] items-center gap-1">
            <IconUser className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            <span className="truncate">{f.personName}</span>
          </span>
        )}
        {f.phone && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <IconPhone className="h-3.5 w-3.5 text-zinc-400" />{f.phone}
          </span>
        )}
        {money !== undefined && (
          <span className="inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-200" title={formatPkrRaw(money) || undefined}>
            <IconBanknote className="h-3.5 w-3.5 text-zinc-400" />{formatPkrShort(money)}
          </span>
        )}
        <span className="ml-auto inline-flex items-center gap-1">
          <ConfidenceMeter value={record.confidence} />
          <IconChevron className={`h-3.5 w-3.5 transition ${selected ? "text-teal-700 dark:text-teal-400" : "text-zinc-300 group-hover:text-zinc-400 dark:text-zinc-600"}`} />
        </span>
      </div>
      {record.status === "needs_follow_up" && record.followUpQuestion && (
        <p className="mt-2.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-2 text-xs leading-relaxed text-orange-900 dark:border-orange-400/20 dark:bg-orange-400/10 dark:text-orange-200">
          <span className="font-semibold">Follow-up asked:</span> {record.followUpQuestion}
        </p>
      )}
    </button>
  );
}

export default function RecordList({
  records, loading, selectedId, onSelect, statusFilter, setStatusFilter,
  showStatusFilter, onIntake, searchActive,
}: {
  records: InboxRecord[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (r: InboxRecord) => void;
  statusFilter: StatusFilter;
  setStatusFilter: (s: StatusFilter) => void;
  showStatusFilter: boolean;
  onIntake: () => void;
  searchActive: boolean;
}) {
  return (
    <section className="flex min-h-[320px] flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] dark:border-zinc-800 dark:bg-zinc-900" aria-label="Records">
      <header className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h2 className="text-sm font-semibold">
          Records{" "}
          <span className="ml-1 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            {loading ? "…" : records.length}
          </span>
        </h2>
        {showStatusFilter && (
          <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="hidden sm:inline">Status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-[13px] font-medium text-zinc-700 outline-none transition focus:border-teal-700 focus:ring-[3px] focus:ring-[var(--ring)] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
              <option value="all">All statuses</option>
              <option value="pending_review">Pending review</option>
              <option value="needs_follow_up">Needs follow-up</option>
              <option value="confirmed">Confirmed</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800" aria-label="Loading records">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-2.5 px-4 py-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
                <div className="flex gap-2 pt-1"><Skeleton className="h-5 w-20 rounded-full" /><Skeleton className="h-5 w-24 rounded-full" /></div>
              </div>
            ))}
          </div>
        ) : records.length === 0 ? (
          <EmptyState
            icon={<IconInbox className="h-6 w-6" />}
            title={searchActive ? "No records match your search" : "This queue is clear"}
            body={searchActive
              ? "Try a plot number, name, phone or a different status filter."
              : "New messages the agent routes here will appear as draft records for staff to review and confirm."}
            action={!searchActive && (
              <button onClick={onIntake} className={btnGhost}><IconPlus className="h-4 w-4" /> Send a test intake</button>
            )}
          />
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {records.map((r) => (
              <RecordRow key={r.id} record={r} selected={r.id === selectedId} onSelect={() => onSelect(r)} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
