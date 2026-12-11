import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { ErrorState, Modal, PageHeader, Spinner, StatusBadge, errorMessage } from '../components/ui';
import { fmtDateTime, fmtMoney } from '../utils/format';
import { ReservationSummary } from './ReservationsPage';
function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
// Monday-first week containing d
function weekStart(d) {
    const x = startOfDay(d);
    const dow = (x.getDay() + 6) % 7; // Mon=0
    return addDays(x, -dow);
}
function monthStart(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function toIsoLocal(d) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
}
export default function CalendarPage() {
    const [mode, setMode] = useState('month');
    const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
    const [selected, setSelected] = useState(null);
    const range = useMemo(() => {
        if (mode === 'day')
            return { from: startOfDay(anchor), to: addDays(startOfDay(anchor), 1) };
        if (mode === 'week') {
            const s = weekStart(anchor);
            return { from: s, to: addDays(s, 7) };
        }
        const s = weekStart(monthStart(anchor));
        return { from: s, to: addDays(s, 42) };
    }, [mode, anchor]);
    const reservationsQ = useQuery({
        queryKey: ['calendar', toIsoLocal(range.from), toIsoLocal(range.to)],
        queryFn: () => api.get(`/api/reservations/calendar?from=${encodeURIComponent(toIsoLocal(range.from))}&to=${encodeURIComponent(toIsoLocal(range.to))}`),
    });
    const vehiclesQ = useQuery({ queryKey: ['vehicles'], queryFn: () => api.get('/api/vehicles') });
    const move = (dir) => {
        setAnchor((a) => {
            if (mode === 'day')
                return addDays(a, dir);
            if (mode === 'week')
                return addDays(a, dir * 7);
            return new Date(a.getFullYear(), a.getMonth() + dir, 1);
        });
    };
    const reservations = reservationsQ.data || [];
    const onDay = (d) => reservations.filter((r) => {
        const p = new Date(r.pickupAt);
        const ret = new Date(r.returnAt);
        return startOfDay(p) <= startOfDay(d) && startOfDay(d) < addDays(startOfDay(ret), ret.getHours() === 0 && ret.getMinutes() === 0 ? 0 : 1) && !(sameDay(startOfDay(ret), startOfDay(d)) && ret.getHours() === 0 && ret.getMinutes() === 0);
    });
    const title = mode === 'day'
        ? anchor.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
        : mode === 'week'
            ? `Week of ${weekStart(anchor).toLocaleDateString()} – ${addDays(weekStart(anchor), 6).toLocaleDateString()}`
            : anchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const chip = (r) => (_jsxs("button", { onClick: () => setSelected(r), className: "block w-full text-left rounded px-1.5 py-1 text-[11px] leading-tight bg-brand-100 text-brand-700 hover:bg-brand-50 dark:bg-slate-700 dark:text-blue-200 dark:hover:bg-slate-600 truncate", title: `${r.code} · ${r.customerName} · ${r.vehicleLabel}`, children: [r.code, " \u00B7 ", r.customerName] }, r.id));
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Reservation calendar", subtitle: "Availability and overlapping bookings (double-booking is prevented by the backend)", actions: (_jsx("div", { className: "flex items-center gap-1", children: ['day', 'week', 'month'].map((m) => (_jsx("button", { className: mode === m ? 'btn-primary btn-sm capitalize' : 'btn-secondary btn-sm capitalize', onClick: () => setMode(m), children: m }, m))) })) }), _jsxs("div", { className: "flex items-center gap-2 mb-3", children: [_jsx("button", { className: "btn-secondary btn-sm", onClick: () => move(-1), "aria-label": "Previous", children: "\u2039" }), _jsx("button", { className: "btn-secondary btn-sm", onClick: () => setAnchor(startOfDay(new Date())), children: "Today" }), _jsx("button", { className: "btn-secondary btn-sm", onClick: () => move(1), "aria-label": "Next", children: "\u203A" }), _jsx("h2", { className: "text-base font-semibold text-slate-800 dark:text-slate-100", children: title })] }), reservationsQ.isLoading ? _jsx(Spinner, {}) : reservationsQ.isError ? _jsx(ErrorState, { message: errorMessage(reservationsQ.error), onRetry: () => reservationsQ.refetch() }) : (_jsxs(_Fragment, { children: [mode === 'month' ? (_jsxs("div", { className: "card overflow-hidden", children: [_jsx("div", { className: "grid grid-cols-7 border-b border-slate-200 dark:border-slate-700", children: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (_jsx("div", { className: "th text-center", children: d }, d))) }), _jsx("div", { className: "grid grid-cols-7", children: Array.from({ length: 42 }, (_, i) => addDays(range.from, i)).map((d, i) => {
                                    const inMonth = d.getMonth() === anchor.getMonth();
                                    const dayRes = onDay(d);
                                    return (_jsxs("div", { className: `min-h-[92px] border-b border-r border-slate-100 dark:border-slate-800 p-1 ${inMonth ? '' : 'opacity-40'} ${sameDay(d, new Date()) ? 'bg-brand-50 dark:bg-slate-800' : ''}`, children: [_jsx("p", { className: "text-xs font-medium text-slate-500 dark:text-slate-400 mb-1", children: d.getDate() }), _jsxs("div", { className: "space-y-1", children: [dayRes.slice(0, 3).map(chip), dayRes.length > 3 ? _jsxs("p", { className: "text-[11px] text-slate-400", children: ["+", dayRes.length - 3, " more"] }) : null] })] }, i));
                                }) })] })) : null, mode === 'week' ? (_jsx("div", { className: "grid md:grid-cols-7 gap-2", children: Array.from({ length: 7 }, (_, i) => addDays(range.from, i)).map((d, i) => (_jsxs("div", { className: "card p-2 min-h-[140px]", children: [_jsxs("p", { className: "text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1", children: [d.toLocaleDateString(undefined, { weekday: 'short' }), " ", d.getDate()] }), _jsxs("div", { className: "space-y-1", children: [onDay(d).map(chip), onDay(d).length === 0 ? _jsx("p", { className: "text-xs text-slate-400", children: "Free" }) : null] })] }, i))) })) : null, mode === 'day' ? (_jsxs("div", { className: "grid lg:grid-cols-3 gap-4", children: [_jsxs("div", { className: "card p-4 lg:col-span-2", children: [_jsx("h3", { className: "text-sm font-semibold mb-2", children: "Bookings on this day" }), onDay(anchor).length === 0 ? _jsx("p", { className: "text-sm text-slate-400", children: "No reservations touch this day." }) : (_jsx("ul", { className: "space-y-2", children: onDay(anchor).map((r) => (_jsx("li", { children: _jsxs("button", { className: "w-full text-left rounded border border-slate-200 px-3 py-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800", onClick: () => setSelected(r), children: [_jsx("span", { className: "text-sm font-medium", children: r.code }), " ", _jsx(StatusBadge, { status: r.status }), _jsxs("span", { className: "block text-xs text-slate-500 dark:text-slate-400 mt-0.5", children: [r.customerName, " \u00B7 ", r.vehicleLabel, " \u00B7 ", fmtDateTime(r.pickupAt), " \u2192 ", fmtDateTime(r.returnAt), " \u00B7 ", fmtMoney(r.totalAmount)] })] }) }, r.id))) }))] }), _jsxs("div", { className: "card p-4", children: [_jsx("h3", { className: "text-sm font-semibold mb-2", children: "Vehicles free this day" }), vehiclesQ.isLoading ? _jsx(Spinner, {}) : (_jsx("ul", { className: "text-sm space-y-1", children: (vehiclesQ.data || []).filter((v) => !v.archived).map((v) => {
                                            const busy = reservations.some((r) => r.vehicleId === v.id && onDay(anchor).some((x) => x.id === r.id));
                                            return (_jsxs("li", { className: "flex justify-between gap-2", children: [_jsxs("span", { children: [v.manufacturer, " ", v.model, " (", v.registrationNumber, ")"] }), _jsx("span", { className: busy ? 'text-red-600 dark:text-red-400 text-xs font-medium' : 'text-emerald-600 dark:text-emerald-400 text-xs font-medium', children: busy ? 'Booked' : 'Free' })] }, v.id));
                                        }) })), _jsx(Link, { className: "btn-primary btn-sm mt-3 inline-flex", to: "/reservations/new", children: "New reservation" })] })] })) : null] })), _jsx(Modal, { open: !!selected, title: selected ? `Reservation ${selected.code}` : '', onClose: () => setSelected(null), wide: true, children: selected ? (_jsxs(_Fragment, { children: [_jsx(ReservationSummary, { r: selected }), _jsxs("div", { className: "flex gap-2 mt-4", children: [_jsx(Link, { className: "btn-primary", to: `/rentals/new?reservationId=${selected.id}`, children: "Start rental" }), _jsx(Link, { className: "btn-secondary", to: `/reservations/${selected.id}/edit`, children: "Edit reservation" })] })] })) : null })] }));
}
