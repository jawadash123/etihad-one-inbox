/** PKR 4,400,000 -> "PKR 44.0 lac"; also crore-aware. */
export function formatPkrShort(value?: number | null): string | null {
  if (value === undefined || value === null || Number.isNaN(value)) return null;
  const abs = Math.abs(value);
  if (abs >= 10_000_000) return `PKR ${(value / 10_000_000).toFixed(2)} crore`;
  if (abs >= 100_000) return `PKR ${(value / 100_000).toFixed(1)} lac`;
  return `PKR ${value.toLocaleString("en-PK")}`;
}

export function formatPkrRaw(value?: number | null): string | null {
  if (value === undefined || value === null || Number.isNaN(value)) return null;
  return `PKR ${value.toLocaleString("en-PK")}`;
}

export function confidencePct(confidence?: number | null): number {
  if (!confidence && confidence !== 0) return 0;
  // API may send 0..1 or 0..100; normalise both.
  return Math.round(confidence <= 1 ? confidence * 100 : confidence);
}

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Karachi",
});

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : dateFmt.format(d);
}

export function relativeTime(iso?: string | null): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDateTime(iso);
}

export function initials(nameOrEmail: string): string {
  const base = nameOrEmail.split("@")[0].replace(/[._-]+/g, " ").trim();
  const parts = base.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "U") + (parts[1]?.[0] || "")).toUpperCase();
}

export function humanizeField(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}
