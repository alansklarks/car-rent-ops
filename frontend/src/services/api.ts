// Thin fetch wrapper around the local Spring Boot REST API (same origin in
// production — served by Spring Boot into the JavaFX WebView; proxied in dev).
const TOKEN_KEY = 'cr_token';
const USER_KEY = 'cr_user';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getToken(): string | null { return localStorage.getItem(TOKEN_KEY); }
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY);
}
export function getStoredUser<T>(): T | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as T; } catch { return null; }
}
export function setStoredUser(user: unknown) {
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user)); else localStorage.removeItem(USER_KEY);
}
export function clearSession() { setToken(null); setStoredUser(null); }

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getToken();
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(extra || {}) };
}

async function parseError(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status})`;
  let code = '';
  try {
    const body = await res.json();
    const err = body && body.error ? body.error : body;
    if (err && typeof err === 'object') {
      if (err.message) message = String(err.message);
      if (err.code) code = String(err.code);
    }
  } catch { /* non-JSON error body */ }
  return new ApiError(message, res.status, code);
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: authHeaders(init && init.headers ? (init.headers as Record<string, string>) : undefined),
    });
  } catch {
    throw new ApiError('Cannot reach the local backend. Is the application running?', 0, 'OFFLINE');
  }
  if (res.status === 401) {
    clearSession();
    window.dispatchEvent(new CustomEvent('cr:unauthorized'));
    throw new ApiError('Session expired or not signed in. Please sign in again.', 401, 'UNAUTHORIZED');
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/** Authenticated file download (invoices, receipts, exports, documents) as a blob. */
export async function download(path: string, filename: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(path, { headers: authHeaders() });
  } catch {
    throw new ApiError('Cannot reach the local backend.', 0, 'OFFLINE');
  }
  if (res.status === 401) {
    clearSession();
    window.dispatchEvent(new CustomEvent('cr:unauthorized'));
    throw new ApiError('Session expired. Please sign in again.', 401, 'UNAUTHORIZED');
  }
  if (!res.ok) throw await parseError(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Multipart upload helper (vehicle/customer documents, photos). */
export async function upload<T>(path: string, form: FormData): Promise<T> {
  return request<T>(path, { method: 'POST', body: form });
}

export function qs(params: Record<string, string | number | null | undefined>): string {
  const parts: string[] = [];
  Object.keys(params).forEach((k) => {
    const v = params[k];
    if (v !== null && v !== undefined && v !== '') parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  });
  return parts.length ? `?${parts.join('&')}` : '';
}
