// API client: base URL, token storage, Accept-Language, and automatic token refresh.
//
// Refresh rules (backend E5):
// - POST /api/users/rotate-token takes the REFRESH token and only works once the access token
//   has expired (409 otherwise). It returns a new pair and revokes the old one.
// - so: before a request, if the access token is expired -> rotate first.
//   if a request still gets 401 -> try one rotation; a 409 there means the access token wasn't
//   expired, i.e. the session was revoked (logout elsewhere, deleted account) -> sign out.
import type { Lang, Tokens } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

const ACCESS_KEY = "tbh.accessToken";
const REFRESH_KEY = "tbh.refreshToken";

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

/* ---------------- token storage ---------------- */

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const listeners = new Set<() => void>();
/** Called whenever the tokens change (this tab or another one). */
export const onSessionChange = (callback: () => void) => {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
};
const emit = () => listeners.forEach((callback) => callback());

if (typeof window !== "undefined") {
  // another tab logged in / out / rotated the tokens
  window.addEventListener("storage", (event) => {
    if (event.key === ACCESS_KEY || event.key === REFRESH_KEY || event.key === null) emit();
  });
}

export const getTokens = (): Tokens | null => {
  const accessToken = read(ACCESS_KEY);
  const refreshToken = read(REFRESH_KEY);
  return accessToken && refreshToken ? { accessToken, refreshToken } : null;
};

export const setTokens = (tokens: Tokens) => {
  try {
    localStorage.setItem(ACCESS_KEY, tokens.accessToken);
    localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  } catch {
    // storage blocked (private mode) -> nothing we can do, the user stays logged out
  }
  emit();
};

export const clearTokens = () => {
  try {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  } catch {}
  emit();
};

const isExpired = (token: string) => {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(base64));
    return typeof exp === "number" && exp * 1000 <= Date.now();
  } catch {
    return false; // can't tell -> let the server decide
  }
};

/* ---------------- refresh (one at a time) ---------------- */

type RefreshResult = "ok" | "still-valid" | "failed" | "unavailable";
let refreshing: Promise<RefreshResult> | null = null;

const doRefresh = async (): Promise<RefreshResult> => {
  const tokens = getTokens();
  if (!tokens) return "failed";
  try {
    const res = await fetch(`${API_URL}/api/users/rotate-token`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokens.refreshToken}`, "Accept-Language": currentLang },
    });
    if (res.ok) {
      const body = await res.json();
      setTokens(body.data);
      return "ok";
    }
    if (res.status === 409) return "still-valid";
    if (res.status >= 500) return "unavailable"; // Redis down (503) -> don't log the user out
    // another tab may have rotated first (our refresh token is now revoked)
    // -> give it a moment to store the new pair before deciding we are logged out
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const now = getTokens();
    if (now && now.refreshToken !== tokens.refreshToken) return "ok";
    return "failed";
  } catch {
    return "unavailable";
  }
};

const refresh = () => {
  if (!refreshing) refreshing = doRefresh().finally(() => (refreshing = null));
  return refreshing;
};

/* ---------------- request ---------------- */

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** false = never send the token (login, register ...). default: send it when logged in */
  auth?: boolean;
  /** use this token instead of the stored access token (logout of a stale session) */
  token?: string;
};

export type ApiResponse<T> = { data: T; message: string };

export async function api<T = unknown>(path: string, options: Options = {}): Promise<ApiResponse<T>> {
  const { method = "GET", body, query, auth = true } = options;

  const url = new URL(`${API_URL}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }

  let tokens = auth ? getTokens() : null;
  if (tokens && !options.token && isExpired(tokens.accessToken)) {
    const result = await refresh();
    if (result === "failed") clearTokens();
    tokens = getTokens();
  }

  const send = (accessToken?: string) => {
    const headers: Record<string, string> = { "Accept-Language": currentLang };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const token = options.token ?? accessToken;
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  };

  let res: Response;
  try {
    res = await send(tokens?.accessToken);
    if (res.status === 401 && tokens && !options.token) {
      const result = await refresh();
      if (result === "ok") res = await send(getTokens()?.accessToken);
      else if (result !== "unavailable") clearTokens();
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
