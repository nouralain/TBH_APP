// API client: base URL, session cookies, Accept-Language, and automatic token refresh.
//
// The tokens live in httpOnly cookies set by the API, so this code never sees them. All we keep
// is a non-secret "there is a session" marker in localStorage, so guests don't hit /profile and
// other tabs hear about login / logout.
//
// Refresh rules (backend E5):
// - POST /api/users/rotate-token uses the refresh cookie and only works once the access token
//   has expired (409 otherwise). It sets a new pair and revokes the old one.
// - so: a request gets 401 -> rotate once and retry. 409 means another tab already rotated
//   (cookies are shared) -> just retry. 401 from rotate -> the session is over -> sign out.
import type { Lang } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

const SESSION_KEY = "tbh.session";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number, // 0 = network error / API unreachable
    public retryAfter?: number, // seconds, from the Retry-After header on 429
    public fields?: string[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/* ---------------- language ---------------- */

let currentLang: Lang = "en";
export const setApiLanguage = (lang: Lang) => {
  currentLang = lang;
};

/* ---------------- session marker ---------------- */

const listeners = new Set<() => void>();
/** Called whenever the session starts or ends (this tab or another one). */
export const onSessionChange = (callback: () => void) => {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
};
const emit = () => listeners.forEach((callback) => callback());

if (typeof window !== "undefined") {
  // tokens saved by the old version of the app: remove them, they must not stay readable
  try {
    localStorage.removeItem("tbh.accessToken");
    localStorage.removeItem("tbh.refreshToken");
  } catch {}
  // another tab logged in / out
  window.addEventListener("storage", (event) => {
    if (event.key === SESSION_KEY || event.key === null) emit();
  });
}

export const hasSession = () => {
  try {
    return localStorage.getItem(SESSION_KEY) !== null;
  } catch {
    return false;
  }
};

export const startSession = () => {
  try {
    localStorage.setItem(SESSION_KEY, "1");
  } catch {
    // storage blocked (private mode) -> nothing we can do, the user stays logged out
  }
  emit();
};

export const endLocalSession = () => {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {}
  emit();
};

/* ---------------- refresh (one at a time) ---------------- */

type RefreshResult = "ok" | "failed" | "unavailable";
let refreshing: Promise<RefreshResult> | null = null;

const post = (path: string) =>
  fetch(`${API_URL}${path}`, { method: "POST", credentials: "include", headers: { "Accept-Language": currentLang } });

const doRefresh = async (): Promise<RefreshResult> => {
  try {
    const res = await post("/api/users/rotate-token");
    if (res.ok || res.status === 409) return "ok";
    // Redis down (503), rate limited ... -> don't log the user out
    if (res.status !== 401) return "unavailable";
    await post("/api/auth/clear-session");
    return "failed";
  } catch {
    return "unavailable";
  }
};

// the Web Lock makes tabs take turns: two parallel rotations would make the loser look logged out
const lockedRefresh = async (): Promise<RefreshResult> =>
  navigator.locks ? await navigator.locks.request("tbh.refresh", doRefresh) : doRefresh();

const refresh = () => {
  if (!refreshing) refreshing = lockedRefresh().finally(() => (refreshing = null));
  return refreshing;
};

/* ---------------- request ---------------- */

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** false = public request: no refresh on 401. default: use the session when there is one */
  auth?: boolean;
};

export type ApiResponse<T> = { data: T; message: string };

export async function api<T = unknown>(path: string, options: Options = {}): Promise<ApiResponse<T>> {
  const { method = "GET", body, query, auth = true } = options;

  const url = new URL(`${API_URL}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }

  const useSession = auth && hasSession();
  // /api/auth/* needs "include" even while logged out, otherwise the browser drops Set-Cookie.
  // logged out everywhere else -> "omit", so a leftover cookie can't turn a guest into a user
  const credentials: RequestCredentials = useSession || path.startsWith("/api/auth/") ? "include" : "omit";

  const send = () => {
    const headers: Record<string, string> = { "Accept-Language": currentLang };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    return fetch(url, { method, headers, credentials, body: body === undefined ? undefined : JSON.stringify(body) });
  };

  let res: Response;
  try {
    res = await send();
    if (res.status === 401 && useSession) {
      const result = await refresh();
      if (result === "ok") res = await send();
      // still 401 after a successful rotation -> the session is really gone
      if (result === "failed" || (result === "ok" && res.status === 401)) endLocalSession();
    }
  } catch {
    throw new ApiError("network", 0);
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const retryAfter = Number(res.headers.get("Retry-After")) || undefined;
    throw new ApiError(json?.message ?? res.statusText ?? "error", res.status, retryAfter, json?.fields);
  }
  return { data: json?.data as T, message: json?.message ?? "" };
}
