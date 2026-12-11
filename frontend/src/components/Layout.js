import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, qs } from '../services/api';
import { useAuth, useTheme, hasRole } from '../store/AppStore';
import { fmtDate } from '../utils/format';
const NAV = [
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
    const inputRef = useRef(null);
    const boxRef = useRef(null);
    useEffect(() => {
        const onKey = (e) => {
            var _a, _b;
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                (_a = inputRef.current) === null || _a === void 0 ? void 0 : _a.focus();
                (_b = inputRef.current) === null || _b === void 0 ? void 0 : _b.select();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);
    useEffect(() => {
        const onClick = (e) => {
            if (boxRef.current && !boxRef.current.contains(e.target))
                setOpen(false);
        };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, []);
    const trimmed = q.trim();
    const vehiclesQ = useQuery({
        queryKey: ['search-vehicles', trimmed],
        queryFn: () => api.get(`/api/vehicles${qs({ search: trimmed })}`),
        enabled: trimmed.length >= 2,
    });
    const customersQ = useQuery({
        queryKey: ['search-customers', trimmed],
        queryFn: () => api.get(`/api/customers${qs({ search: trimmed })}`),
        enabled: trimmed.length >= 2,
    });
    const go = (path) => { setOpen(false); setQ(''); navigate(path); };
    return (_jsxs("div", { ref: boxRef, className: "relative flex-1 max-w-md", children: [_jsx("input", { ref: inputRef, className: "input", placeholder: "Search vehicles & customers\u2026  (Ctrl+K)", value: q, "aria-label": "Global search", onChange: (e) => { setQ(e.target.value); setOpen(true); }, onFocus: () => setOpen(true), onKeyDown: (e) => { if (e.key === 'Enter' && trimmed)
                    go(`/vehicles${qs({ search: trimmed })}`); } }), open && trimmed.length >= 2 ? (_jsxs("div", { className: "absolute z-40 mt-1 w-full card shadow-lg max-h-80 overflow-y-auto p-2", children: [_jsx("p", { className: "label px-1", children: "Vehicles" }), (vehiclesQ.data || []).slice(0, 5).map((v) => (_jsxs("button", { className: "block w-full text-left rounded px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800", onClick: () => go(`/vehicles${qs({ search: v.registrationNumber })}`), children: [v.manufacturer, " ", v.model, " \u00B7 ", v.registrationNumber] }, v.id))), vehiclesQ.data && vehiclesQ.data.length === 0 ? _jsx("p", { className: "px-2 py-1 text-xs text-slate-400", children: "No vehicles" }) : null, _jsx("p", { className: "label px-1 mt-2", children: "Customers" }), (customersQ.data || []).slice(0, 5).map((c) => (_jsxs("button", { className: "block w-full text-left rounded px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800", onClick: () => go(`/customers${qs({ search: `${c.firstName} ${c.lastName}` })}`), children: [c.firstName, " ", c.lastName, c.email ? ` · ${c.email}` : ''] }, c.id))), customersQ.data && customersQ.data.length === 0 ? _jsx("p", { className: "px-2 py-1 text-xs text-slate-400", children: "No customers" }) : null] })) : null] }));
}
function NotificationBell() {
    var _a;
    const navigate = useNavigate();
    const unreadQ = useQuery({
        queryKey: ['unread'],
        queryFn: () => api.get('/api/notifications/unread-count'),
        refetchInterval: 60000,
    });
    const recentQ = useQuery({
        queryKey: ['notifications-mini'],
        queryFn: () => api.get('/api/notifications'),
    });
    const unread = ((_a = unreadQ.data) === null || _a === void 0 ? void 0 : _a.unread) || 0;
    const [open, setOpen] = useState(false);
    const boxRef = useRef(null);
    useEffect(() => {
        const onClick = (e) => { if (boxRef.current && !boxRef.current.contains(e.target))
            setOpen(false); };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, []);
    return (_jsxs("div", { ref: boxRef, className: "relative", children: [_jsxs("button", { className: "btn-ghost relative", onClick: () => setOpen((o) => !o), "aria-label": "Notifications", children: [_jsx("span", { "aria-hidden": true, children: "\u266A" }), unread > 0 ? (_jsx("span", { className: "absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-red-600 text-white text-[11px] leading-[18px] text-center px-1", children: unread })) : null] }), open ? (_jsxs("div", { className: "absolute right-0 z-40 mt-1 w-80 card shadow-lg p-2 max-h-96 overflow-y-auto", children: [_jsxs("div", { className: "flex items-center justify-between px-1 pb-1", children: [_jsx("span", { className: "label mb-0", children: "Notifications" }), _jsx("button", { className: "link text-xs", onClick: () => { setOpen(false); navigate('/notifications'); }, children: "View all" })] }), (recentQ.data || []).slice(0, 8).map((n) => (_jsxs("div", { className: `px-2 py-1.5 rounded ${n.read ? '' : 'bg-brand-50 dark:bg-slate-800'}`, children: [_jsx("p", { className: "text-sm font-medium text-slate-800 dark:text-slate-100", children: n.title }), _jsx("p", { className: "text-xs text-slate-500 dark:text-slate-400 line-clamp-2", children: n.message }), _jsx("p", { className: "text-[11px] text-slate-400", children: fmtDate(n.createdAt) })] }, n.id))), recentQ.data && recentQ.data.length === 0 ? _jsx("p", { className: "px-2 py-3 text-sm text-slate-400", children: "No notifications" }) : null] })) : null] }));
}
export default function Layout() {
    const { user, logout } = useAuth();
    const { theme, toggle } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const menuRef = useRef(null);
    useEffect(() => {
        const onClick = (e) => { if (menuRef.current && !menuRef.current.contains(e.target))
            setMenuOpen(false); };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, []);
    useEffect(() => { setSidebarOpen(false); }, [location.pathname]);
    const visibleNav = NAV.filter((n) => !n.roles || hasRole(user, n.roles));
    return (_jsxs("div", { className: "flex h-full min-h-screen", children: [_jsxs("aside", { className: `${sidebarOpen ? 'flex' : 'hidden'} md:flex flex-col w-56 shrink-0 border-r border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-700 fixed md:static inset-y-0 z-50`, children: [_jsx("div", { className: "px-4 py-4 border-b border-slate-200 dark:border-slate-700", children: _jsxs(Link, { to: "/dashboard", className: "flex items-center gap-2", children: [_jsx("span", { className: "inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-white font-bold", children: "C" }), _jsxs("span", { children: [_jsx("span", { className: "block text-sm font-semibold text-slate-900 dark:text-white leading-tight", children: "Car Rental" }), _jsx("span", { className: "block text-[11px] text-slate-400 leading-tight", children: "Desktop \u00B7 offline" })] })] }) }), _jsx("nav", { className: "flex-1 overflow-y-auto p-2 space-y-0.5", "aria-label": "Main navigation", children: visibleNav.map((n) => (_jsxs(NavLink, { to: n.to, className: ({ isActive }) => `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${isActive ? 'bg-brand-50 text-brand-700 font-medium dark:bg-slate-800 dark:text-blue-300' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`, children: [_jsx("span", { className: "w-4 text-center", "aria-hidden": true, children: n.icon }), n.label] }, n.to))) }), _jsx("div", { className: "p-3 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-400", children: "Data stays on this computer. Alt+1\u20269 jumps between sections." })] }), sidebarOpen ? _jsx("button", { className: "fixed inset-0 bg-black/40 z-40 md:hidden", onClick: () => setSidebarOpen(false), "aria-label": "Close navigation" }) : null, _jsxs("div", { className: "flex-1 flex flex-col min-w-0", children: [_jsxs("header", { className: "flex items-center gap-2 px-3 sm:px-4 py-2.5 border-b border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-700 sticky top-0 z-30", children: [_jsx("button", { className: "btn-ghost btn-sm md:hidden", onClick: () => setSidebarOpen(true), "aria-label": "Open navigation", children: "\u2630" }), _jsx(GlobalSearch, {}), _jsx(NotificationBell, {}), _jsx("button", { className: "btn-ghost btn-sm", onClick: toggle, "aria-label": "Toggle theme", title: "Toggle light/dark theme", children: theme === 'dark' ? '☀' : '☾' }), _jsxs("div", { ref: menuRef, className: "relative", children: [_jsxs("button", { className: "btn-secondary btn-sm", onClick: () => setMenuOpen((o) => !o), "aria-haspopup": "menu", "aria-expanded": menuOpen, children: [(user === null || user === void 0 ? void 0 : user.displayName) || (user === null || user === void 0 ? void 0 : user.username) || 'User', " \u25BE"] }), menuOpen ? (_jsxs("div", { className: "absolute right-0 z-40 mt-1 w-56 card shadow-lg p-2", role: "menu", children: [_jsxs("p", { className: "px-2 py-1 text-xs text-slate-500 dark:text-slate-400", children: [user === null || user === void 0 ? void 0 : user.username, " \u00B7 ", user === null || user === void 0 ? void 0 : user.role.replace(/_/g, ' ')] }), _jsx("button", { className: "block w-full text-left rounded px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800", onClick: () => { setMenuOpen(false); navigate('/settings'); }, children: "Settings & password" }), _jsx("button", { className: "block w-full text-left rounded px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800", onClick: () => { setMenuOpen(false); logout(); navigate('/login'); }, children: "Sign out" })] })) : null] })] }), _jsx("main", { className: "flex-1 p-3 sm:p-4 lg:p-6 overflow-y-auto", children: _jsx(Outlet, {}) })] })] }));
}
