"use client";
import { useCallback, useEffect, useState } from "react";
import { API_URL, api, ApiError } from "@/lib/api";
import { DEPARTMENTS, SEEDED_USERS, type Health, type Session } from "@/lib/types";
import { BrandMark, DEPT_DOT, btnPrimary, inputCls } from "./bits";
import { IconAlert, IconCheck, IconMic, IconImage, IconRefresh, IconShield, IconSpinner, IconType } from "./icons";

export default function Login({
  onLogin, dark, toggleDark,
}: {
  onLogin: (s: Session) => void;
  dark: boolean;
  toggleDark: () => void;
}) {
  const [email, setEmail] = useState("sales@etihad.local");
  const [password, setPassword] = useState("etihad123");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthDown, setHealthDown] = useState(false);

  const checkHealth = useCallback(async () => {
    setHealthDown(false);
    try {
      setHealth(await api.health());
    } catch {
      setHealth(null);
      setHealthDown(true);
    }
  }, []);

  useEffect(() => { void checkHealth(); }, [checkHealth]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const session = await api.login(email.trim(), password);
      onLogin(session);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 0
            ? err.message
            : err.message || "Sign-in failed. Check the email and password."
          : "Sign-in failed. Please try again.",
      );
      if (err instanceof ApiError && err.status === 0) setHealthDown(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <section className="relative overflow-hidden bg-zinc-950 text-zinc-100">
        <div className="pointer-events-none absolute inset-0 opacity-[0.55]" aria-hidden="true"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(45,212,191,0.16) 1px, transparent 0)", backgroundSize: "26px 26px" }} />
        <div className="relative mx-auto flex max-w-xl flex-col px-6 py-10 sm:px-10 lg:min-h-screen lg:justify-between lg:py-14">
          <div className="flex items-center gap-3">
            <BrandMark size="lg" />
            <div>
              <p className="text-lg font-semibold tracking-tight">One Inbox</p>
              <p className="text-[13px] text-zinc-400">Etihad Town · Staff operations</p>
            </div>
          </div>

          <div className="py-12 lg:py-0">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              Every message, routed to the right desk — nothing saved without your approval.
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-zinc-400">
              Text, voice notes and images in English or Roman Urdu are read by the agent,
              verified against plot, owner, dealer and dues records, then queued for staff
              to review, fix and confirm.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {[
                { icon: <IconType className="h-3.5 w-3.5" />, label: "Text" },
                { icon: <IconMic className="h-3.5 w-3.5" />, label: "Voice notes" },
                { icon: <IconImage className="h-3.5 w-3.5" />, label: "Receipts & screenshots" },
                { icon: <IconShield className="h-3.5 w-3.5" />, label: "Injection-guarded" },
              ].map((c) => (
                <span key={c.label} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-[13px] text-zinc-300">
                  <span className="text-teal-400">{c.icon}</span>{c.label}
                </span>
              ))}
            </div>
            <ul className="mt-10 hidden space-y-2.5 lg:block">
              {DEPARTMENTS.map((d) => (
                <li key={d.id} className="flex items-center gap-2.5 text-sm text-zinc-400">
                  <span className={`h-1.5 w-1.5 rounded-full ${DEPT_DOT[d.id]}`} />
                  {d.name}
                </li>
              ))}
            </ul>
          </div>

          <p className="hidden text-[13px] text-zinc-500 lg:block">
            Agent drafts only. Confirmation is always a human action.
          </p>
        </div>
      </section>

      {/* Form panel */}
      <section className="relative flex items-center justify-center px-6 py-12 sm:px-10">
        <button onClick={toggleDark} className="absolute right-6 top-6 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-[13px] font-medium text-zinc-600 shadow-sm transition hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white">
          {dark ? "Light mode" : "Dark mode"}
        </button>
        <div className="animate-fade-up w-full max-w-[420px]">
          <h2 className="text-2xl font-semibold tracking-tight">Sign in to your queue</h2>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            Pick a department account for the demo, or type your own.
          </p>

          <div className="mt-6 flex flex-wrap gap-1.5" role="group" aria-label="Seeded demo accounts">
            {SEEDED_USERS.map((u) => {
              const active = email === u.email;
              return (
                <button key={u.email} type="button"
                  onClick={() => { setEmail(u.email); setPassword("etihad123"); setError(null); }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] ${
                    active
                      ? "border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600"
                      : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                  }`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-white" : DEPT_DOT[u.department]}`} />
                  {u.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-zinc-700 dark:text-zinc-300">Email</label>
              <input id="email" type="email" autoComplete="username" required value={email}
                onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="sales@etihad.local" />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-[13px] font-medium text-zinc-700 dark:text-zinc-300">Password</label>
              <input id="password" type="password" autoComplete="current-password" required value={password}
                onChange={(e) => setPassword(e.target.value)} className={inputCls} />
              <p className="mt-1.5 text-xs text-zinc-400 dark:text-zinc-500">
                Demo password for every seeded account: <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">etihad123</code>
              </p>
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200">
                <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="leading-snug">{error}</span>
              </div>
            )}

            <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-2.5`}>
              {busy ? <><IconSpinner /> Signing in…</> : "Sign in"}
            </button>
          </form>

          <div className="mt-8 rounded-xl border border-zinc-200 bg-white px-4 py-3.5 text-[13px] dark:border-zinc-800 dark:bg-zinc-900">
            {health ? (
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-zinc-600 dark:text-zinc-300">
                <span className="inline-flex items-center gap-1.5 font-medium text-teal-700 dark:text-teal-400">
                  <span className="h-2 w-2 rounded-full bg-teal-500" /> API connected
                </span>
                <span>Provider: <span className="font-medium text-zinc-800 dark:text-zinc-100">{health.provider}</span></span>
                <span>Database: <span className="font-medium text-zinc-800 dark:text-zinc-100">{health.database}</span></span>
              </p>
            ) : healthDown ? (
              <div className="text-zinc-600 dark:text-zinc-300">
                <p className="flex items-center gap-1.5 font-medium text-rose-700 dark:text-rose-300">
                  <span className="h-2 w-2 rounded-full bg-rose-500" /> API unreachable at {API_URL}
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Start the backend from the repo root, then retry:
                  <code className="ml-1.5 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">npm run dev:api</code>
                </p>
                <button onClick={() => void checkHealth()} className="mt-2.5 inline-flex items-center gap-1.5 font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400">
                  <IconRefresh className="h-3.5 w-3.5" /> Retry connection
                </button>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-zinc-500"><IconSpinner className="h-3.5 w-3.5" /> Checking API…</p>
            )}
          </div>

          <p className="mt-6 flex items-center gap-1.5 text-xs text-zinc-400 dark:text-zinc-500">
            <IconCheck className="h-3.5 w-3.5 text-teal-600" />
            Session is kept on this device only. Sign out from the sidebar.
          </p>
        </div>
      </section>
    </div>
  );
}
