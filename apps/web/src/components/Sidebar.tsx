"use client";
import { initials } from "@/lib/format";
import { DEPARTMENTS, type Department, type Health, type SessionUser } from "@/lib/types";
import { BrandMark, DEPT_DOT } from "./bits";
import {
  IconCheckCircle, IconDb, IconHelp, IconInbox, IconLogout, IconMoon,
  IconPlus, IconScroll, IconSpark, IconSun,
} from "./icons";

export type View =
  | { type: "all" }
  | { type: "department"; department: string }
  | { type: "followup" }
  | { type: "confirmed" }
  | { type: "audit" };

export function viewTitle(view: View): { title: string; subtitle: string } {
  switch (view.type) {
    case "all": return { title: "All inbox", subtitle: "Every department, newest first" };
    case "department": {
      const d = DEPARTMENTS.find((x) => x.id === view.department);
      return { title: d?.name || view.department, subtitle: "Department queue" };
    }
    case "followup": return { title: "Needs follow-up", subtitle: "Waiting on a missing detail — the agent asked instead of guessing" };
    case "confirmed": return { title: "Confirmed", subtitle: "Reviewed and saved by staff" };
    case "audit": return { title: "Audit log", subtitle: "Who did what, and when" };
  }
}

function NavItem({
  active, onClick, icon, label, count, tone = "zinc",
}: {
  active: boolean; onClick: () => void; icon?: React.ReactNode; label: string;
  count?: number; tone?: "zinc" | "amber" | "orange";
}) {
  const countCls =
    tone === "orange" && count
      ? "bg-orange-100 text-orange-800 dark:bg-orange-400/15 dark:text-orange-300"
      : tone === "amber" && count
        ? "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300"
        : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400";
  return (
    <button onClick={onClick} aria-current={active ? "page" : undefined}
      className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left text-sm transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] ${
        active
          ? "bg-teal-700/[0.08] font-medium text-teal-900 dark:bg-teal-400/10 dark:text-teal-100"
          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-50"
      }`}>
      {icon && <span className={active ? "text-teal-700 dark:text-teal-400" : "text-zinc-400 group-hover:text-zinc-500"}>{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && (
        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${countCls}`}>{count}</span>
      )}
    </button>
  );
}

export default function Sidebar({
  view, setView, departments, totals, health, user, onLogout, onIntake,
  dark, toggleDark, mobileOpen, closeMobile,
}: {
  view: View;
  setView: (v: View) => void;
  departments: Department[];
  totals: { pending: number; needsFollowUp: number; confirmed: number };
  health: Health | null;
  user: SessionUser;
  onLogout: () => void;
  onIntake: () => void;
  dark: boolean;
  toggleDark: () => void;
  mobileOpen: boolean;
  closeMobile: () => void;
}) {
  const go = (v: View) => { setView(v); closeMobile(); };
  const deptCount = (id: string) => departments.find((d) => d.id === id)?.pending ?? 0;
  const deptFollowUp = (id: string) => departments.find((d) => d.id === id)?.needsFollowUp ?? 0;

  return (
    <>
      {mobileOpen && (
        <button aria-label="Close menu" onClick={closeMobile}
          className="fixed inset-0 z-40 bg-zinc-950/50 backdrop-blur-[2px] lg:hidden" />
      )}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[272px] shrink-0 flex-col border-r border-zinc-200 bg-stone-50 transition-transform duration-300 dark:border-zinc-800 dark:bg-zinc-950 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-3 px-5 pb-4 pt-5">
          <BrandMark />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-tight">One Inbox</p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">Etihad Town</p>
          </div>
          <button onClick={toggleDark} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            className="ml-auto rounded-lg border border-zinc-200 bg-white p-2 text-zinc-500 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white">
            {dark ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
          </button>
        </div>

        <div className="px-4 pb-3">
          <button onClick={() => { onIntake(); closeMobile(); }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] dark:bg-teal-600 dark:hover:bg-teal-500">
            <IconPlus className="h-4 w-4" /> New intake
          </button>
          <p className="mt-2 text-center text-[11px] text-zinc-400 dark:text-zinc-500">Text · voice note · image</p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Queues">
          <NavItem active={view.type === "all"} onClick={() => go({ type: "all" })}
            icon={<IconInbox className="h-4 w-4" />} label="All inbox" count={totals.pending} tone="amber" />
          <NavItem active={view.type === "followup"} onClick={() => go({ type: "followup" })}
            icon={<IconHelp className="h-4 w-4" />} label="Needs follow-up" count={totals.needsFollowUp} tone="orange" />
          <NavItem active={view.type === "confirmed"} onClick={() => go({ type: "confirmed" })}
            icon={<IconCheckCircle className="h-4 w-4" />} label="Confirmed" count={totals.confirmed} />

          <p className="px-2.5 pb-1.5 pt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
            Departments
          </p>
          <div className="space-y-0.5">
            {DEPARTMENTS.map((d) => (
              <NavItem key={d.id}
                active={view.type === "department" && view.department === d.id}
                onClick={() => go({ type: "department", department: d.id })}
                icon={<span className={`block h-2 w-2 rounded-full ${DEPT_DOT[d.id]}`} />}
                label={d.name}
                count={deptCount(d.id) + deptFollowUp(d.id)}
                tone={deptFollowUp(d.id) > 0 ? "orange" : "amber"} />
            ))}
          </div>

          <p className="px-2.5 pb-1.5 pt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
            Oversight
          </p>
          <NavItem active={view.type === "audit"} onClick={() => go({ type: "audit" })}
            icon={<IconScroll className="h-4 w-4" />} label="Audit log" />
        </nav>

        <div className="border-t border-zinc-200 px-4 py-3.5 dark:border-zinc-800">
          {health ? (
            <div className="space-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <p className="flex items-center gap-2">
                <span className="animate-pulse-dot h-2 w-2 rounded-full bg-teal-500" />
                <span className="font-medium text-zinc-700 dark:text-zinc-200">API online</span>
              </p>
              <p className="flex items-center gap-2 pl-4"><IconSpark className="h-3.5 w-3.5 text-zinc-400" /> Provider · {health.provider}</p>
              <p className="flex items-center gap-2 pl-4"><IconDb className="h-3.5 w-3.5 text-zinc-400" /> Database · {health.database}</p>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> API unreachable
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-zinc-200 px-4 py-3.5 dark:border-zinc-800">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-800 text-[13px] font-semibold text-teal-50 dark:bg-teal-700">
            {initials(user.name || user.email)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name || user.email}</p>
            <p className="truncate text-xs capitalize text-zinc-500 dark:text-zinc-400">
              {DEPARTMENTS.find((d) => d.id === user.department)?.name || user.department} · {user.email}
            </p>
          </div>
          <button onClick={onLogout} aria-label="Sign out" title="Sign out"
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100">
            <IconLogout className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </>
  );
}
