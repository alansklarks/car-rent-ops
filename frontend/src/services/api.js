var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
// Thin fetch wrapper around the local Spring Boot REST API (same origin in
// production — served by Spring Boot into the JavaFX WebView; proxied in dev).
const TOKEN_KEY = 'cr_token';
const USER_KEY = 'cr_user';
export class ApiError extends Error {
    constructor(message, status, code = '') {
        super(message);
        this.status = status;
        this.code = code;
    }
}
export function getToken() { return localStorage.getItem(TOKEN_KEY); }
export function setToken(token) {
    if (token)
        localStorage.setItem(TOKEN_KEY, token);
    else
        localStorage.removeItem(TOKEN_KEY);
}
export function getStoredUser() {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw)
        return null;
    try {
        return JSON.parse(raw);
    }
    catch (_a) {
        return null;
    }
}
export function setStoredUser(user) {
    if (user)
        localStorage.setItem(USER_KEY, JSON.stringify(user));
    else
        localStorage.removeItem(USER_KEY);
}
export function clearSession() { setToken(null); setStoredUser(null); }
function authHeaders(extra) {
    const token = getToken();
    return Object.assign(Object.assign({}, (token ? { Authorization: `Bearer ${token}` } : {})), (extra || {}));
}
function parseError(res) {
    return __awaiter(this, void 0, void 0, function* () {
        let message = `Request failed (${res.status})`;
        let code = '';
        try {
            const body = yield res.json();
            const err = body && body.error ? body.error : body;
            if (err && typeof err === 'object') {
                if (err.message)
                    message = String(err.message);
                if (err.code)
                    code = String(err.code);
            }
        }
        catch ( /* non-JSON error body */_a) { /* non-JSON error body */ }
        return new ApiError(message, res.status, code);
    });
}
export function request(path, init) {
    return __awaiter(this, void 0, void 0, function* () {
        let res;
        try {
            res = yield fetch(path, Object.assign(Object.assign({}, init), { headers: authHeaders(init && init.headers ? init.headers : undefined) }));
        }
        catch (_a) {
            throw new ApiError('Cannot reach the local backend. Is the application running?', 0, 'OFFLINE');
        }
        if (res.status === 401) {
            clearSession();
            window.dispatchEvent(new CustomEvent('cr:unauthorized'));
            throw new ApiError('Session expired or not signed in. Please sign in again.', 401, 'UNAUTHORIZED');
        }
        if (!res.ok)
            throw yield parseError(res);
        if (res.status === 204)
            return undefined;
        const text = yield res.text();
        return (text ? JSON.parse(text) : undefined);
    });
}
export const api = {
    get: (path) => request(path),
    post: (path, body) => request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }),
    put: (path, body) => request(path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body !== null && body !== void 0 ? body : {}) }),
    del: (path) => request(path, { method: 'DELETE' }),
};
/** Authenticated file download (invoices, receipts, exports, documents) as a blob. */
export function download(path, filename) {
    return __awaiter(this, void 0, void 0, function* () {
        let res;
        try {
            res = yield fetch(path, { headers: authHeaders() });
        }
        catch (_a) {
            throw new ApiError('Cannot reach the local backend.', 0, 'OFFLINE');
        }
        if (res.status === 401) {
            clearSession();
            window.dispatchEvent(new CustomEvent('cr:unauthorized'));
            throw new ApiError('Session expired. Please sign in again.', 401, 'UNAUTHORIZED');
        }
        if (!res.ok)
            throw yield parseError(res);
        const blob = yield res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    });
}
/** Multipart upload helper (vehicle/customer documents, photos). */
export function upload(path, form) {
    return __awaiter(this, void 0, void 0, function* () {
        return request(path, { method: 'POST', body: form });
    });
}
export function qs(params) {
    const parts = [];
    Object.keys(params).forEach((k) => {
        const v = params[k];
        if (v !== null && v !== undefined && v !== '')
            parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    });
    return parts.length ? `?${parts.join('&')}` : '';
}
