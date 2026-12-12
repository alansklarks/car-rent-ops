import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, qs } from '../services/api';
import { useAuth, useTheme, hasRole } from '../store/AppStore';
import type { CustomerDto, NotificationDto, VehicleDto } from '../types/api';
import { fmtDate } from '../utils/format';

interface NavItem { to: string; label: string; icon: string; roles?: string[]; }

const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: '◧' },
  { to: '/vehicles', label: 'Vehicles', icon: '▣' },
  { to: '/customers', label: 'Customers', icon: '◉' },
  { to: '/reservations', label: 'Reservations', icon: '▤' },
  { to: '/rentals', label: 'Rentals', icon: '▥' },
  { to: '/calendar', label: 'Calendar', icon: '▦' },
  { to: '/payments', label: 'Payments', icon: '¤' },
  { to: '/expenses', label: 'Expenses', icon: '≡' },
  { to: '/maintenance', label: 'Maintenance', icon: '⚙' },
  { to: '/reports', label: 'Reports', icon: '◨', roles: ['ADMINISTRATOR', 'MANAGER', 'ACCOUNTANT'] },
  { to: '/notifications', label: 'Notifications', icon: '♪' },
  { to: '/users', label: 'Users', icon: '◎', roles: ['ADMINISTRATOR'] },
  { to: '/settings', label: 'Settings', icon: '☰' },
];

function GlobalSearch() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const trimmed = q.trim();
  const vehiclesQ = useQuery<VehicleDto[]>({
    queryKey: ['search-vehicles', trimmed],
    queryFn: () => api.get<VehicleDto[]>(`/api/vehicles${qs({ search: trimmed })}`),
    enabled: trimmed.length >= 2,
  });
  const customersQ = useQuery<CustomerDto[]>({
    queryKey: ['search-customers', trimmed],
    queryFn: () => api.get<CustomerDto[]>(`/api/customers${qs({ search: trimmed })}`),
    enabled: trimmed.length >= 2,
  });

  const go = (path: string) => { setOpen(false); setQ(''); navigate(path); };

  return (
    <div ref={boxRef} className="relative flex-1 max-w-md">
      <input
        ref={inputRef}
        className="input"
        placeholder="Search vehicles & customers…  (Ctrl+K)"
        value={q}
        aria-label="Global search"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter' && trimmed) go(`/vehicles${qs({ search: trimmed })}`); }}
      />
      {open && trimmed.length >= 2 ? (
        <div className="absolute z-40 mt-1 w-full card shadow-lg max-h-80 overflow-y-auto p-2">
          <p className="label px-1">Vehicles</p>
          {(vehiclesQ.data || []).slice(0, 5).map((v) => (
            <button key={v.id} className="block w-full text-left rounded px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => go(`/vehicles${qs({ search: v.registrationNumber })}`)}>
              {v.manufacturer} {v.model} · {v.registrationNumber}
            </button>
          ))}
          {vehiclesQ.data && vehiclesQ.data.length === 0 ? <p className="px-2 py-1 text-xs text-slate-400">No vehicles</p> : null}
          <p className="label px-1 mt-2">Customers</p>
          {(customersQ.data || []).slice(0, 5).map((c) => (
            <button key={c.id} className="block w-full text-left rounded px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => go(`/customers${qs({ search: `${c.firstName} ${c.lastName}` })}`)}>
              {c.firstName} {c.lastName}{c.email ? ` · ${c.email}` : ''}
            </button>
          ))}
          {customersQ.data && customersQ.data.length === 0 ? <p className="px-2 py-1 text-xs text-slate-400">No customers</p> : null}
        </div>
      ) : null}
    </div>
  );
}

function NotificationBell() {
  const navigate = useNavigate();
  const unreadQ = useQuery<{ unread: number }>({
    queryKey: ['unread'],
    queryFn: () => api.get<{ unread: number }>('/api/notifications/unread-count'),
    refetchInterval: 60000,
  });
  const recentQ = useQuery<NotificationDto[]>({
    queryKey: ['notifications-mini'],
    queryFn: () => api.get<NotificationDto[]>('/api/notifications'),
  });
  const unread = unreadQ.data?.unread || 0;
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);
  return (
    <div ref={boxRef} className="relative">
      <button className="btn-ghost relative" onClick={() => setOpen((o) => !o)} aria-label="Notifications">
        <span aria-hidden>♪</span>
        {unread > 0 ? (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-red-600 text-white text-[11px] leading-[18px] text-center px-1">{unread}</span>
        ) : null}
      </button>
      {open ? (
        <div className="absolute right-0 z-40 mt-1 w-80 card shadow-lg p-2 max-h-96 overflow-y-auto">
          <div className="flex items-center justify-between px-1 pb-1">
            <span className="label mb-0">Notifications</span>
            <button className="link text-xs" onClick={() => { setOpen(false); navigate('/notifications'); }}>View all</button>
          </div>
          {(recentQ.data || []).slice(0, 8).map((n) => (
            <div key={n.id} className={`px-2 py-1.5 rounded ${n.read ? '' : 'bg-brand-50 dark:bg-slate-800'}`}>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{n.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{n.message}</p>
              <p className="text-[11px] text-slate-400">{fmtDate(n.createdAt)}</p>
            </div>
          ))}
          {recentQ.data && recentQ.data.length === 0 ? <p className="px-2 py-3 text-sm text-slate-400">No notifications</p> : null}
        </div>
      ) : null}
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);
  useEffect(() => { setSidebarOpen(false); }, [location.pathname]);

  const visibleNav = NAV.filter((n) => !n.roles || hasRole(user, n.roles));

  return (
    <div className="flex h-full min-h-screen">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'flex' : 'hidden'} md:flex flex-col w-56 shrink-0 border-r border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-700 fixed md:static inset-y-0 z-50`}>
        <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-700">
          <Link to="/dashboard" className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-white font-bold">C</span>
            <span>
              <span className="block text-sm font-semibold text-slate-900 dark:text-white leading-tight">Car Rental</span>
              <span className="block text-[11px] text-slate-400 leading-tight">Desktop · offline</span>
            </span>
          </Link>
        </div>
        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5" aria-label="Main navigation">
          {visibleNav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${isActive ? 'bg-brand-50 text-brand-700 font-medium dark:bg-slate-800 dark:text-blue-300' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`
              }
            >
              <span className="w-4 text-center" aria-hidden>{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-400">
          Data stays on this computer. Alt+1…9 jumps between sections.
        </div>
      </aside>
      {sidebarOpen ? <button className="fixed inset-0 bg-black/40 z-40 md:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" /> : null}

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center gap-2 px-3 sm:px-4 py-2.5 border-b border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-700 sticky top-0 z-30">
          <button className="btn-ghost btn-sm md:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">☰</button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <button className="btn-ghost btn-sm" onClick={toggle} aria-label="Toggle theme" title="Toggle light/dark theme">
              {theme === 'dark' ? '☀' : '☾'}
            </button>
            <div ref={menuRef} className="relative">
              <button className="btn-secondary btn-sm" onClick={() => setMenuOpen((o) => !o)} aria-haspopup="menu" aria-expanded={menuOpen}>
                {user?.displayName || user?.username || 'User'} ▾
              </button>
              {menuOpen ? (
                <div className="absolute right-0 z-40 mt-1 w-56 card shadow-lg p-2" role="menu">
                  <p className="px-2 py-1 text-xs text-slate-500 dark:text-slate-400">
                    {user?.username} · {user?.role.replace(/_/g, ' ')}
                  </p>
                  <button className="block w-full text-left rounded px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => { setMenuOpen(false); navigate('/settings'); }}>Settings &amp; password</button>
                  <button className="block w-full text-left rounded px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => { setMenuOpen(false); logout(); navigate('/login'); }}>Sign out</button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <main className="flex-1 p-3 sm:p-4 lg:p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
