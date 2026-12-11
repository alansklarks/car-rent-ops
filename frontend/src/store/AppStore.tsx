import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, clearSession, getStoredUser, getToken, setStoredUser, setToken } from '../services/api';
import type { LoginResponse, UserDto } from '../types/api';

interface AuthState {
  user: UserDto | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}
const AuthContext = createContext<AuthState>({ user: null, login: async () => undefined, logout: () => undefined, refreshUser: async () => undefined });
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(() => (getToken() ? getStoredUser<UserDto>() : null));

  const login = useCallback(async (username: string, password: string) => {
    const resp = await api.post<LoginResponse>('/api/auth/login', { username, password });
    setToken(resp.token);
    setStoredUser(resp.user);
    setUser(resp.user);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) return;
    try {
      const me = await api.get<UserDto>('/api/auth/me');
      setStoredUser(me);
      setUser(me);
    } catch { /* interceptor handles 401 */ }
  }, []);

  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('cr:unauthorized', onUnauthorized);
    return () => window.removeEventListener('cr:unauthorized', onUnauthorized);
  }, []);

  return <AuthContext.Provider value={{ user, login, logout, refreshUser }}>{children}</AuthContext.Provider>;
}

// ---------- Toasts ----------
export interface Toast { id: number; kind: 'success' | 'error' | 'info'; message: string; }
const ToastContext = createContext<(message: string, kind?: Toast['kind']) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  const push = useCallback((message: string, kind: Toast['kind'] = 'info') => {
    const id = ++counter.current;
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 w-80 max-w-[90vw]" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`rounded-md px-3 py-2.5 text-sm shadow-lg text-white ${t.kind === 'error' ? 'bg-red-600' : t.kind === 'success' ? 'bg-emerald-600' : 'bg-slate-800'}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// ---------- Theme (light/dark, persisted locally + synced from settings) ----------
const ThemeContext = createContext<{ theme: 'light' | 'dark'; toggle: () => void; setTheme: (t: 'light' | 'dark') => void }>({
  theme: 'light', toggle: () => undefined, setTheme: () => undefined,
});
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => (localStorage.getItem('cr_theme') === 'dark' ? 'dark' : 'light'));
  const setTheme = useCallback((t: 'light' | 'dark') => {
    setThemeState(t);
    localStorage.setItem('cr_theme', t);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  const toggle = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme]);
  return <ThemeContext.Provider value={{ theme, toggle, setTheme }}>{children}</ThemeContext.Provider>;
}

export function hasRole(user: UserDto | null, roles: string[]): boolean {
  return !!user && roles.indexOf(user.role) >= 0;
}
