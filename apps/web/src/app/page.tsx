"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AuditView from "@/components/AuditView";
import IntakeDrawer from "@/components/IntakeDrawer";
import Login from "@/components/Login";
import RecordDetail from "@/components/RecordDetail";
import RecordList, { type StatusFilter } from "@/components/RecordList";
import Sidebar, { viewTitle, type View } from "@/components/Sidebar";
import {
  Skeleton, Toasts, btnGhost, btnPrimary, cardCls, type Toast,
} from "@/components/bits";
import {
  IconAlert, IconCheckCircle, IconHelp, IconInbox, IconPlus,
  IconRefresh, IconSearch, IconSpark,
} from "@/components/icons";
import { API_URL, api, ApiError, loadSession, saveSession } from "@/lib/api";
import { confidencePct } from "@/lib/format";
import type {
  AuditEntry, Department, Health, InboxRecord, RecordFields, Session, Stats,
} from "@/lib/types";

export default function Page() {
  const [session, setSession] = useState<Session | null>(null);
  const [booted, setBooted] = useState(false);
  const [dark, setDark] = useState(false);
  const [view, setView] = useState<View>({ type: "all" });
  const [health, setHealth] = useState<Health | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [records, setRecords] = useState<InboxRecord[]>([]);
  const [detail, setDetail] = useState<InboxRecord | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const toastId = useRef(0);

  const token = session?.token || null;

  const toast = useCallback((kind: Toast["kind"], title: string, body?: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-3), { id, kind, title, body }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  useEffect(() => {
    setSession(loadSession());
    setDark(document.documentElement.classList.contains("dark"));
    setBooted(true);
  }, []);

  const toggleDark = useCallback(() => {
    setDark((d) => {
      const next = !d;
      document.documentElement.classList.toggle("dark", next);
      try { localStorage.setItem("one-inbox-theme", next ? "dark" : "light"); } catch { /* ignore */ }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleAuthError = useCallback((err: unknown): boolean => {
    if (err instanceof ApiError && err.status === 401) {
      saveSession(null);
      setSession(null);
      toast("error", "Session expired", "Please sign in again.");
      return true;
    }
    return false;
  }, [toast]);

  const fetchAggregates = useCallback(async () => {
    if (!token) return;
    const [h, d, s] = await Promise.allSettled([
      api.health(), api.departments(token), api.stats(token),
    ]);
    if (h.status === "fulfilled") setHealth(h.value); else setHealth(null);
    if (d.status === "fulfilled") setDepartments(d.value);
    if (s.status === "fulfilled") setStats(s.value);
  }, [token]);

  const fetchRecords = useCallback(async (keepSelection = true) => {
    if (!token || view.type === "audit") return;
    setLoading(true);
    try {
      const filter: { department?: string; status?: string } = {};
      if (view.type === "department") {
        filter.department = view.department;
        if (statusFilter !== "all") filter.status = statusFilter;
      } else if (view.type === "all") {
        if (statusFilter !== "all") filter.status = statusFilter;
      } else if (view.type === "followup") filter.status = "needs_follow_up";
      else if (view.type === "confirmed") filter.status = "confirmed";
      const list = await api.records(token, filter);
      setRecords(list);
      setLoadError(null);
      setDetail((current) => {
        if (keepSelection && current && list.some((r) => r.id === current.id)) return current;
        return list[0] || null;
      });
    } catch (err) {
      if (!handleAuthError(err)) {
        setLoadError(err instanceof Error ? err.message : "Could not load records.");
      }
    } finally {
      setLoading(false);
    }
  }, [token, view, statusFilter, handleAuthError]);

  const fetchAudit = useCallback(async () => {
    if (!token) return;
    setAuditLoading(true);
    try {
      setAudit(await api.audit(token));
    } catch (err) {
      if (!handleAuthError(err) && view.type === "audit") {
        toast("error", "Could not load the audit log", err instanceof Error ? err.message : undefined);
      }
    } finally {
      setAuditLoading(false);
    }
  }, [token, view.type, handleAuthError, toast]);

  useEffect(() => {
    if (!session) return;
    void fetchAggregates();
  }, [session, fetchAggregates]);

  useEffect(() => {
    if (!session) return;
    if (view.type === "audit") void fetchAudit();
    else void fetchRecords(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, view, statusFilter]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchAggregates(), view.type === "audit" ? fetchAudit() : fetchRecords(true)]);
  }, [fetchAggregates, fetchAudit, fetchRecords, view.type]);

  const selectRecord = useCallback(async (record: InboxRecord, scroll = true) => {
    setDetail(record);
    if (scroll && window.innerWidth < 1280) {
      requestAnimationFrame(() =>
        detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
    setDetailLoading(true);
    try {
      const fresh = await api.record(token, record.id);
      setDetail(fresh);
      setRecords((list) => list.map((r) => (r.id === fresh.id ? fresh : r)));
    } catch {
      /* list copy is already shown */
    } finally {
      setDetailLoading(false);
    }
    void fetchAudit();
  }, [token, fetchAudit]);

  const openRecordById = useCallback(async (id: string) => {
    setView({ type: "all" });
    setStatusFilter("all");
    setSearch("");
    try {
      const record = await api.record(token, id);
      setDetail(record);
    } catch (err) {
      toast("error", "Could not open that record", err instanceof Error ? err.message : undefined);
    }
  }, [token, toast]);

  const applyUpdated = useCallback((updated: InboxRecord) => {
    setDetail(updated);
    setRecords((list) => list.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  const afterMutation = useCallback(async (updated: InboxRecord) => {
    applyUpdated(updated);
    await Promise.all([fetchAggregates(), fetchRecords(true), fetchAudit()]);
    setDetail(updated);
  }, [applyUpdated, fetchAggregates, fetchRecords, fetchAudit]);

  const guard = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      if (!handleAuthError(err)) {
        toast("error", "Something went wrong", err instanceof Error ? err.message : "Please try again.");
      }
      throw err;
    }
  }, [handleAuthError, toast]);

  const handlers = {
    save: (fields: RecordFields) =>
      guard(async () => {
        if (!detail) return;
        const updated = await api.patchRecord(token, detail.id, fields);
        await afterMutation(updated);
        toast("success", "Changes saved", "The draft is updated. Confirm it when you are satisfied.");
      }),
    confirm: (fields: RecordFields | null) =>
      guard(async () => {
        if (!detail) return;
        if (fields) await api.patchRecord(token, detail.id, fields);
        const updated = await api.confirm(token, detail.id);
        await afterMutation(updated);
        toast("success", "Record confirmed", `${updated.departmentName} · saved by ${session?.user.name || session?.user.email}.`);
      }),
    reject: () =>
      guard(async () => {
        if (!detail) return;
        const updated = await api.reject(token, detail.id);
        await afterMutation(updated);
        toast("info", "Draft rejected", "It was closed without being saved as a confirmed record.");
      }),
    followUp: (question: string) =>
      guard(async () => {
        if (!detail) return;
        const updated = await api.followUp(token, detail.id, question);
        await afterMutation(updated);
        toast("success", "Follow-up asked", "The record now waits in Needs follow-up.");
      }),
    reply: (answer: string) =>
      guard(async () => {
        if (!detail) return;
        const updated = await api.followUpReply(token, detail.id, answer);
        await afterMutation(updated);
        toast("success", "Reply recorded", updated.status === "needs_follow_up"
          ? "The agent still needs more detail — see the updated question."
          : "The record is ready for review again.");
      }),
  };

  async function intakeCreated(record: InboxRecord) {
    toast(
      record.injectionSuspected ? "error" : "success",
      record.injectionSuspected ? "Draft created — injection suspected" : "Draft created",
      `Routed to ${record.departmentName}${record.status === "needs_follow_up" ? " · needs follow-up" : " · pending your review"}.`,
    );
    setSearch("");
    setStatusFilter("all");
    setView({ type: "department", department: String(record.department) });
    setDetail(record);
    await fetchAggregates();
    void fetchAudit();
    requestAnimationFrame(() =>
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    return record;
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const hay = [
        r.title, r.summary, r.departmentName, r.status,
        r.fields.plotId, r.fields.block, r.fields.personName, r.fields.phone,
        r.fields.dealerName, r.fields.issue, r.message?.rawText,
      ].filter(Boolean).join(" ").toLowerCase();
      return q.split(/\s+/).every((word) => hay.includes(word));
    });
  }, [records, search]);

  const recordAudit = useMemo(
    () => (detail ? audit.filter((a) => String(a.recordId || a.record_id || "") === detail.id) : []),
    [audit, detail],
  );

  if (!booted) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="w-full max-w-sm space-y-3 px-6">
          <Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-10 w-full" />
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <Login dark={dark} toggleDark={toggleDark} onLogin={(s) => {
          saveSession(s);
          setSession(s);
          setView({ type: "all" });
          toast("success", `Welcome, ${s.user.name || s.user.email}`, "Your department queue is ready.");
        }} />
        <Toasts toasts={toasts} dismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
      </>
    );
  }

  const { title, subtitle } = viewTitle(view);
  const totals = {
    pending: stats?.pending ?? departments.reduce((n, d) => n + (d.pending || 0), 0),
    needsFollowUp: stats?.needsFollowUp ?? departments.reduce((n, d) => n + (d.needsFollowUp || 0), 0),
    confirmed: stats?.confirmed ?? departments.reduce((n, d) => n + (d.confirmed || 0), 0),
  };

  const statCards = [
    { label: "Pending review", value: totals.pending, icon: <IconInbox className="h-5 w-5" />, tone: "text-amber-600 bg-amber-50 ring-amber-600/15 dark:bg-amber-400/10 dark:text-amber-300", go: () => { setView({ type: "all" }); setStatusFilter("pending_review"); } },
    { label: "Needs follow-up", value: totals.needsFollowUp, icon: <IconHelp className="h-5 w-5" />, tone: "text-orange-600 bg-orange-50 ring-orange-600/15 dark:bg-orange-400/10 dark:text-orange-300", go: () => setView({ type: "followup" }) },
    { label: "Confirmed", value: totals.confirmed, icon: <IconCheckCircle className="h-5 w-5" />, tone: "text-emerald-600 bg-emerald-50 ring-emerald-600/15 dark:bg-emerald-400/10 dark:text-emerald-300", go: () => setView({ type: "confirmed" }) },
    { label: "Avg. agent confidence", value: stats ? `${confidencePct(stats.avgConfidence)}%` : "—", icon: <IconSpark className="h-5 w-5" />, tone: "text-teal-700 bg-teal-50 ring-teal-600/15 dark:bg-teal-400/10 dark:text-teal-300", go: () => setView({ type: "all" }) },
  ];

  return (
    <div className="flex min-h-screen">
      <Sidebar
        view={view} setView={setView} departments={departments} totals={totals}
        health={health} user={session.user}
        onLogout={() => { saveSession(null); setSession(null); setDetail(null); setRecords([]); }}
        onIntake={() => setIntakeOpen(true)}
        dark={dark} toggleDark={toggleDark}
        mobileOpen={mobileNav} closeMobile={() => setMobileNav(false)}
      />

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-zinc-200 bg-stone-100/85 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/85">
          <div className="mx-auto flex max-w-[1560px] items-center gap-3 px-4 py-3.5 sm:px-6">
            <button onClick={() => setMobileNav(true)} aria-label="Open menu"
              className="rounded-lg border border-zinc-300 bg-white p-2 text-zinc-600 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 lg:hidden">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
              <p className="hidden truncate text-[13px] text-zinc-500 dark:text-zinc-400 sm:block">{subtitle}</p>
            </div>
            <div className="relative ml-auto w-full max-w-sm">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input ref={searchRef} value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search plot, name, phone…"
                aria-label="Search records"
                className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-9 pr-14 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.04)] outline-none transition placeholder:text-zinc-400 focus:border-teal-700 focus:ring-[3px] focus:ring-[var(--ring)] dark:border-zinc-700 dark:bg-zinc-900 dark:placeholder:text-zinc-500 dark:focus:border-teal-400" />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-sans text-[11px] font-medium text-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 sm:block">
                ⌘K
              </kbd>
            </div>
            <button onClick={() => void refreshAll()} aria-label="Refresh" title="Refresh"
              className="shrink-0 rounded-lg border border-zinc-300 bg-white p-2 text-zinc-500 shadow-sm transition hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white">
              <IconRefresh className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button onClick={() => setIntakeOpen(true)} className={`${btnPrimary} hidden shrink-0 sm:inline-flex`}>
              <IconPlus className="h-4 w-4" /> New intake
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-[1560px] space-y-5 px-4 py-5 sm:px-6">
          {loadError && (
            <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-900 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-100 sm:flex-row sm:items-center">
              <IconAlert className="h-5 w-5 shrink-0" />
              <div className="flex-1 text-sm leading-relaxed">
                <p className="font-semibold">Cannot reach the One Inbox API at {API_URL}.</p>
                <p className="mt-0.5 text-rose-800/90 dark:text-rose-200/90">
                  {loadError} Start the backend from the repo root with{" "}
                  <code className="rounded bg-white/70 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-900">npm run dev:api</code>,
                  then retry. No demo data is shown in its place.
                </p>
              </div>
              <button onClick={() => void refreshAll()} className={`${btnGhost} shrink-0`}>
                <IconRefresh className="h-4 w-4" /> Retry
              </button>
            </div>
          )}

          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Queue summary">
            {statCards.map((c) => (
              <button key={c.label} onClick={c.go}
                className={`${cardCls} group flex items-center gap-3.5 px-4 py-4 text-left transition hover:border-zinc-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] dark:hover:border-zinc-700`}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${c.tone}`}>{c.icon}</span>
                <span className="min-w-0">
                  <span className="block text-2xl font-semibold tabular-nums tracking-tight">
                    {loading && !stats ? "…" : c.value}
                  </span>
                  <span className="block truncate text-[13px] text-zinc-500 dark:text-zinc-400">{c.label}</span>
                </span>
              </button>
            ))}
          </section>

          {view.type === "audit" ? (
            <AuditView entries={audit} loading={auditLoading} onOpenRecord={(id) => void openRecordById(id)} />
          ) : (
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(370px,5fr)_7fr]">
              <div className="xl:sticky xl:top-[92px] xl:h-[calc(100vh-116px)] [&>section]:h-full">
                <RecordList
                  records={filtered} loading={loading} selectedId={detail?.id || null}
                  onSelect={(r) => void selectRecord(r)}
                  statusFilter={statusFilter} setStatusFilter={setStatusFilter}
                  showStatusFilter={view.type === "all" || view.type === "department"}
                  onIntake={() => setIntakeOpen(true)}
                  searchActive={Boolean(search.trim()) || statusFilter !== "all"}
                />
              </div>
              <div ref={detailRef} className="scroll-mt-24">
                <RecordDetail
                  record={detail} loading={detailLoading || loading} audit={recordAudit}
                  onSave={handlers.save} onConfirm={handlers.confirm} onReject={handlers.reject}
                  onFollowUp={handlers.followUp} onReply={handlers.reply}
                />
              </div>
            </div>
          )}

          <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 pb-2 pt-1 text-xs text-zinc-400 dark:text-zinc-500">
            <span>One Inbox · Etihad Town</span>
            <span>Agent drafts only — staff confirm every record.</span>
            {stats && <span className="tabular-nums">{stats.total} total · {stats.rejected} rejected</span>}
            <span className="ml-auto hidden sm:inline">Press <kbd className="rounded border border-zinc-200 bg-white px-1 py-px font-sans dark:border-zinc-700 dark:bg-zinc-900">⌘K</kbd> to search</span>
          </footer>
        </div>
      </main>

      <IntakeDrawer
        open={intakeOpen} onClose={() => setIntakeOpen(false)}
        onText={async (text, channel) => intakeCreated((await guard(() => api.intakeText(token, text, channel))).record)}
        onFile={async (file, kind, caption) => intakeCreated((await guard(() => api.intakeFile(token, file, kind, caption))).record)}
      />
      <Toasts toasts={toasts} dismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  );
}
