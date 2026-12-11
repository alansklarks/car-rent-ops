var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, clearSession, getStoredUser, getToken, setStoredUser, setToken } from '../services/api';
const AuthContext = createContext({ user: null, login: () => __awaiter(void 0, void 0, void 0, function* () { return undefined; }), logout: () => undefined, refreshUser: () => __awaiter(void 0, void 0, void 0, function* () { return undefined; }) });
export const useAuth = () => useContext(AuthContext);
export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => (getToken() ? getStoredUser() : null));
    const login = useCallback((username, password) => __awaiter(this, void 0, void 0, function* () {
        const resp = yield api.post('/api/auth/login', { username, password });
        setToken(resp.token);
        setStoredUser(resp.user);
        setUser(resp.user);
    }), []);
    const logout = useCallback(() => {
        clearSession();
        setUser(null);
    }, []);
    const refreshUser = useCallback(() => __awaiter(this, void 0, void 0, function* () {
        if (!getToken())
            return;
        try {
            const me = yield api.get('/api/auth/me');
            setStoredUser(me);
            setUser(me);
        }
        catch ( /* interceptor handles 401 */_a) { /* interceptor handles 401 */ }
    }), []);
    useEffect(() => {
        const onUnauthorized = () => setUser(null);
        window.addEventListener('cr:unauthorized', onUnauthorized);
        return () => window.removeEventListener('cr:unauthorized', onUnauthorized);
    }, []);
    return _jsx(AuthContext.Provider, { value: { user, login, logout, refreshUser }, children: children });
}
const ToastContext = createContext(() => undefined);
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const counter = useRef(0);
    const push = useCallback((message, kind = 'info') => {
        const id = ++counter.current;
        setToasts((t) => [...t, { id, kind, message }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
    }, []);
    return (_jsxs(ToastContext.Provider, { value: push, children: [children, _jsx("div", { className: "fixed bottom-4 right-4 z-[90] flex flex-col gap-2 w-80 max-w-[90vw]", "aria-live": "polite", children: toasts.map((t) => (_jsx("div", { className: `rounded-md px-3 py-2.5 text-sm shadow-lg text-white ${t.kind === 'error' ? 'bg-red-600' : t.kind === 'success' ? 'bg-emerald-600' : 'bg-slate-800'}`, children: t.message }, t.id))) })] }));
}
// ---------- Theme (light/dark, persisted locally + synced from settings) ----------
const ThemeContext = createContext({
    theme: 'light', toggle: () => undefined, setTheme: () => undefined,
});
export const useTheme = () => useContext(ThemeContext);
export function ThemeProvider({ children }) {
    const [theme, setThemeState] = useState(() => (localStorage.getItem('cr_theme') === 'dark' ? 'dark' : 'light'));
    const setTheme = useCallback((t) => {
        setThemeState(t);
        localStorage.setItem('cr_theme', t);
    }, []);
    useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
    }, [theme]);
    const toggle = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme]);
    return _jsx(ThemeContext.Provider, { value: { theme, toggle, setTheme }, children: children });
}
export function hasRole(user, roles) {
    return !!user && roles.indexOf(user.role) >= 0;
}
