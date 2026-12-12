import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3, Bell, CalendarDays, Car, ChevronsLeft, ChevronsRight, ClipboardList, CreditCard,
  KeyRound, LayoutDashboard, LogOut, Menu, Moon, PanelLeft, Receipt, Settings as SettingsIcon,
  Sun, UserCog, Users, Wrench, type LucideIcon,
} from 'lucide-react';
import { api, qs } from '../services/api';
import { useAuth, useTheme, hasRole } from '../store/AppStore';
import type { CustomerDto, NotificationDto, VehicleDto } from '../types/api';
import { fmtDate } from '../utils/format';

interface NavItem { section?: string; to: string; label: string; icon: LucideIcon; roles?: string[]; }

// Grouped like hotel-ops' AppLayout NAV: `section` on the first item of a
// group renders the small caps heading (or a separator when collapsed).
// Settings lives in the sidebar footer, not in this list.
const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { section: 'OPERATIONS', to: '/vehicles', label: 'Vehicles', icon: Car },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/reservations', label: 'Reservations', icon: ClipboardList },
  { to: '/rentals', label: 'Rentals', icon: KeyRound },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { section: 'FINANCIAL', to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { section: 'ADMINISTRATION', to: '/maintenance', label: 'Maintenance', icon: Wrench },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['ADMINISTRATOR', 'MANAGER', 'ACCOUNTANT'] },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/users', label: 'Users', icon: UserCog, roles: ['ADMINISTRATOR'] },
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
        <Bell className="h-4 w-4" />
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Desktop sidebar collapsed to the icon rail (device-level preference,
  // persisted like the theme; mirrors hotel-ops' sidebarCollapsed).
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('cr_sidebar_collapsed') === '1',
  );
  const toggleSidebar = () => setSidebarCollapsed((c) => !c);

  useEffect(() => {
    localStorage.setItem('cr_sidebar_collapsed', sidebarCollapsed ? '1' : '0');
  }, [sidebarCollapsed]);
  useEffect(() => { setSidebarOpen(false); }, [location.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        // Don't steal the chord while typing in a form field.
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const visibleNav = NAV.filter((n) => !n.roles || hasRole(user, n.roles));

  const navLinkClass = (collapsed: boolean) => ({ isActive }: { isActive: boolean }) =>
    `flex items-center rounded-md text-sm font-medium ${
      collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2'
    } ${isActive ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`;

  // Desktop sidebar can collapse to an icon rail; the mobile drawer
  // always renders expanded (labels are how touch users navigate).
  const renderSidebar = (collapsed: boolean, showToggle: boolean) => (
    <div className="flex h-full flex-col">
      <div
        className={`flex items-center gap-2 border-b border-slate-200 py-4 dark:border-slate-800 ${
          collapsed ? 'justify-center px-2' : 'px-4'
        }`}
        title={collapsed ? 'Car Rental' : undefined}
      >
        <Link to="/dashboard" className="flex items-center gap-2" aria-label="Car Rental — Dashboard" onClick={() => setSidebarOpen(false)}>
          <Car className="h-6 w-6 shrink-0 text-blue-600" />
          {!collapsed && (
            <span>
              <span className="block text-sm font-bold leading-tight">CAR RENTAL</span>
              <span className="block text-[11px] text-slate-400">Desktop · v1.0.0</span>
            </span>
          )}
        </Link>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Main navigation">
        {visibleNav.map((item, i) => (
          <div key={item.to}>
            {item.section && visibleNav[i - 1]?.section !== item.section && (collapsed
              ? <div className="mx-3 my-3 border-t border-slate-200 dark:border-slate-800" role="separator" />
              : <p className="mb-1 mt-4 px-2 text-[10px] font-bold tracking-widest text-slate-400">{item.section}</p>)}
            <NavLink
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={navLinkClass(collapsed)}
            >
              <item.icon className={collapsed ? 'h-5 w-5 shrink-0' : 'h-4 w-4 shrink-0'} />
              {!collapsed && item.label}
            </NavLink>
          </div>
        ))}
      </nav>
      <div className="border-t border-slate-200 px-2 py-3 dark:border-slate-800">
        <NavLink
          to="/settings"
          onClick={() => setSidebarOpen(false)}
          title={collapsed ? 'Settings' : undefined}
          aria-label={collapsed ? 'Settings' : undefined}
          className={navLinkClass(collapsed)}
        >
          <SettingsIcon className={collapsed ? 'h-5 w-5 shrink-0' : 'h-4 w-4 shrink-0'} />
          {!collapsed && 'Settings'}
        </NavLink>
        {showToggle && (
          <button
            onClick={toggleSidebar}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`mt-1 flex w-full items-center rounded-md text-sm font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 ${
              collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2'
            }`}
          >
            {collapsed
              ? <ChevronsRight className="h-5 w-5 shrink-0" />
              : <><ChevronsLeft className="h-4 w-4 shrink-0" /> Collapse</>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-screen">
      {/* Sidebar */}
      <aside className={`hidden shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 dark:border-slate-800 dark:bg-slate-900 md:block ${
        sidebarCollapsed ? 'w-[72px]' : 'w-64'
      }`}>{renderSidebar(sidebarCollapsed, true)}</aside>
      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" />
          <aside className="absolute left-0 top-0 h-full w-64 bg-white dark:bg-slate-900">{renderSidebar(false, false)}</aside>
        </div>
      ) : null}

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center gap-2 px-3 sm:px-4 py-2.5 border-b border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-700 sticky top-0 z-30">
          <button className="btn-ghost btn-sm hidden md:inline-flex" onClick={toggleSidebar}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}>
            <PanelLeft className="h-4 w-4" />
          </button>
          <button className="btn-ghost btn-sm md:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu className="h-4 w-4" /></button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-2">
            <button className="btn-ghost btn-sm" onClick={toggle} aria-label="Toggle theme" title="Toggle light/dark theme">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <NotificationBell />
            <div className="ml-2 hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight text-slate-800 dark:text-slate-100">{user?.displayName || user?.username || 'User'}</p>
              <p className="text-[11px] leading-tight text-slate-400">{user?.role.replace(/_/g, ' ')}</p>
            </div>
            <button className="btn-ghost btn-sm" onClick={() => { logout(); navigate('/login'); }} aria-label="Sign out" title="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>
        <main className="flex-1 p-3 sm:p-4 lg:p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
