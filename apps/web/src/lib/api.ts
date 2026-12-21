import type {
  AuditEntry,
  Department,
  Health,
  InboxRecord,
  RecordFields,
  Session,
  Stats,
} from "./types";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:4000";

const SESSION_KEY = "one-inbox-session";

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    return parsed?.token && parsed?.user?.email ? parsed : null;
  } catch {
    return null;
  }
}
export function saveSession(session: Session | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable */
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  token?: string | null,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        ...(init.body && !(init.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers || {}),
      },
    });
  } catch {
    throw new ApiError(
      `Cannot reach the API at ${API_URL}. Is it running? Start it with: npm run dev:api`,
      0,
    );
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg =
      (data as { message?: string; error?: string } | null)?.message ||
      (data as { error?: string } | null)?.error ||
      (typeof data === "string" && data) ||
      `Request failed (${res.status})`;
    throw new ApiError(Array.isArray(msg) ? msg.join(", ") : String(msg), res.status);
  }
  return data as T;
}

const qs = (params: Record<string, string | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const api = {
  health: () => request<Health>("/health"),
  login: (email: string, password: string) =>
    request<Session>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  departments: (token?: string | null) =>
    request<Department[]>("/departments", {}, token),
  records: (
    token: string | null,
    filter: { department?: string; status?: string } = {},
  ) => request<InboxRecord[]>(`/records${qs(filter)}`, {}, token),
  record: (token: string | null, id: string) =>
    request<InboxRecord>(`/records/${encodeURIComponent(id)}`, {}, token),
  intakeText: (token: string | null, text: string, channel?: string) =>
    request<{ record: InboxRecord }>("/intake/text", {
      method: "POST",
      body: JSON.stringify({ text, ...(channel ? { channel } : {}) }),
    }, token),
  intakeFile: (
    token: string | null,
    file: File,
    kind: "voice" | "image",
    text?: string,
  ) => {
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    if (text?.trim()) form.append("text", text.trim());
    return request<{ record: InboxRecord }>(
      "/intake/file",
      { method: "POST", body: form },
      token,
    );
  },
  patchRecord: (token: string | null, id: string, fields: RecordFields) =>
    request<InboxRecord>(`/records/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ fields }),
    }, token),
  confirm: (token: string | null, id: string) =>
    request<InboxRecord>(`/records/${encodeURIComponent(id)}/confirm`, {
      method: "POST",
      body: JSON.stringify({}),
    }, token),
  reject: (token: string | null, id: string) =>
    request<InboxRecord>(`/records/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      body: JSON.stringify({}),
    }, token),
  followUp: (token: string | null, id: string, question: string) =>
    request<InboxRecord>(`/records/${encodeURIComponent(id)}/follow-up`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }, token),
  followUpReply: (token: string | null, id: string, answer: string) =>
    request<InboxRecord>(`/records/${encodeURIComponent(id)}/follow-up/reply`, {
      method: "POST",
      body: JSON.stringify({ answer }),
    }, token),
  audit: (token: string | null) => request<AuditEntry[]>("/audit", {}, token),
  stats: (token: string | null) => request<Stats>("/stats", {}, token),
};
