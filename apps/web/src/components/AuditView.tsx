"use client";
import { formatDateTime, relativeTime } from "@/lib/format";
import type { AuditEntry } from "@/lib/types";
import { EmptyState, Skeleton, cardCls } from "./bits";
import { IconScroll } from "./icons";

export default function AuditView({
  entries, loading, onOpenRecord,
}: {
  entries: AuditEntry[];
  loading: boolean;
  onOpenRecord: (recordId: string) => void;
}) {
  return (
    <section className={`${cardCls} overflow-hidden`} aria-label="Audit log">
      <header className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
        <h2 className="text-sm font-semibold">
          Audit log{" "}
          <span className="ml-1 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            {loading ? "…" : entries.length}
          </span>
        </h2>
        <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
          Every intake, edit, follow-up, confirmation and rejection — newest first.
        </p>
      </header>
      {loading ? (
        <div className="space-y-3 px-5 py-5" aria-label="Loading audit log">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-5 w-full" />)}
        </div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<IconScroll className="h-6 w-6" />}
          title="No audit entries yet"
          body="Actions on records will be logged here as staff review, edit and confirm them."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
                <th className="px-5 py-3 font-semibold">Action</th>
                <th className="px-5 py-3 font-semibold">Actor</th>
                <th className="px-5 py-3 font-semibold">Detail</th>
                <th className="px-5 py-3 font-semibold">Record</th>
                <th className="px-5 py-3 text-right font-semibold">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {entries.map((a, i) => {
                const recordId = a.recordId || a.record_id;
                return (
                  <tr key={a.id || i} className="transition hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                    <td className="whitespace-nowrap px-5 py-3 font-medium capitalize">
                      {String(a.action || "event").replace(/_/g, " ")}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-zinc-600 dark:text-zinc-300">
                      {String(a.actor || a.user || "—")}
                    </td>
                    <td className="max-w-[340px] px-5 py-3 text-zinc-500 dark:text-zinc-400">
                      <span className="line-clamp-2">{String(a.detail || a.details || a.message || "—")}</span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      {recordId ? (
                        <button onClick={() => onOpenRecord(String(recordId))}
                          className="font-mono text-xs font-medium text-teal-700 underline-offset-2 hover:underline dark:text-teal-400">
                          {String(recordId).slice(0, 12)}…
                        </button>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-zinc-500 dark:text-zinc-400"
                      title={formatDateTime(a.createdAt || a.at)}>
                      {relativeTime(a.createdAt || a.at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
