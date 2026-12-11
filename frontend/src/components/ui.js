import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { humanize } from '../utils/format';
// ---------- Page header ----------
export function PageHeader({ title, subtitle, actions }) {
    return (_jsxs("div", { className: "flex flex-wrap items-start justify-between gap-3 mb-4", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-xl font-semibold text-slate-900 dark:text-white", children: title }), subtitle ? _jsx("p", { className: "text-sm text-slate-500 dark:text-slate-400", children: subtitle }) : null] }), actions ? _jsx("div", { className: "flex flex-wrap gap-2", children: actions }) : null] }));
}
// ---------- Status badges ----------
const BADGE_STYLES = {
    AVAILABLE: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
    RESERVED: 'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200',
    RENTED: 'bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-200',
    UNDER_MAINTENANCE: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
    OUT_OF_SERVICE: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    INACTIVE: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
    PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
    CONFIRMED: 'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200',
    ACTIVE: 'bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-200',
    COMPLETED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
    CANCELLED: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    NO_SHOW: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
    SCHEDULED: 'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200',
};
export function StatusBadge({ status }) {
    if (!status)
        return _jsx("span", { children: "\u2014" });
    const cls = BADGE_STYLES[status] || 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
    return _jsx("span", { className: `inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cls}`, children: humanize(status) });
}
// ---------- Loading / empty / error states ----------
export function Spinner({ label = 'Loading…' }) {
    return (_jsxs("div", { className: "flex items-center gap-2 py-10 justify-center text-slate-500 dark:text-slate-400", role: "status", children: [_jsx("span", { className: "inline-block h-5 w-5 rounded-full border-2 border-slate-300 border-t-brand-600 animate-spin" }), _jsx("span", { className: "text-sm", children: label })] }));
}
export function EmptyState({ title, hint }) {
    return (_jsxs("div", { className: "py-10 text-center", children: [_jsx("p", { className: "text-sm font-medium text-slate-600 dark:text-slate-300", children: title }), hint ? _jsx("p", { className: "text-xs text-slate-400 mt-1", children: hint }) : null] }));
}
export function ErrorState({ message, onRetry }) {
    return (_jsxs("div", { className: "card p-4 my-4 border-red-300 bg-red-50 dark:bg-red-950 dark:border-red-800", role: "alert", children: [_jsx("p", { className: "text-sm text-red-700 dark:text-red-300", children: message }), onRetry ? _jsx("button", { className: "btn-secondary btn-sm mt-2", onClick: onRetry, children: "Retry" }) : null] }));
}
export function errorMessage(err) {
    if (err instanceof Error)
        return err.message;
    return 'Something went wrong.';
}
// ---------- Modal ----------
export function Modal({ open, title, onClose, children, wide }) {
    const ref = useRef(null);
    useEffect(() => {
        if (!open)
            return;
        const onKey = (e) => { if (e.key === 'Escape')
            onClose(); };
        document.addEventListener('keydown', onKey);
        const prev = document.activeElement;
        const t = setTimeout(() => { const el = ref.current && ref.current.querySelector('input,select,textarea,button'); if (el)
            el.focus(); }, 30);
        return () => { document.removeEventListener('keydown', onKey); clearTimeout(t); if (prev && prev.focus)
            prev.focus(); };
    }, [open, onClose]);
    if (!open)
        return null;
    return (_jsx("div", { className: "fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/50 p-4", onClick: onClose, role: "dialog", "aria-modal": "true", "aria-label": title, children: _jsxs("div", { ref: ref, className: `card w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} my-8`, onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700", children: [_jsx("h2", { className: "text-base font-semibold text-slate-900 dark:text-white", children: title }), _jsx("button", { className: "btn-ghost btn-sm", onClick: onClose, "aria-label": "Close", children: "\u2715" })] }), _jsx("div", { className: "px-4 py-4", children: children })] }) }));
}
// ---------- Confirm dialog ----------
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, busy, onCancel, onConfirm }) {
    return (_jsxs(Modal, { open: open, title: title, onClose: onCancel, children: [_jsx("p", { className: "text-sm text-slate-600 dark:text-slate-300", children: message }), _jsxs("div", { className: "flex justify-end gap-2 mt-5", children: [_jsx("button", { className: "btn-secondary", onClick: onCancel, disabled: busy, children: "Cancel" }), _jsx("button", { className: danger ? 'btn-danger' : 'btn-primary', onClick: onConfirm, disabled: busy, children: busy ? 'Working…' : confirmLabel })] })] }));
}
// ---------- Form field ----------
export function Field({ label, children, hint }) {
    return (_jsxs("div", { children: [_jsx("label", { className: "label", children: label }), children, hint ? _jsx("p", { className: "text-xs text-slate-400 mt-1", children: hint }) : null] }));
}
// ---------- Pagination ----------
export function Pagination({ page, pageSize, total, onPage }) {
    const pages = Math.max(1, Math.ceil(total / pageSize));
    if (pages <= 1)
        return null;
    return (_jsxs("div", { className: "flex items-center justify-between mt-3 text-sm text-slate-500 dark:text-slate-400", children: [_jsxs("span", { children: ["Page ", page + 1, " of ", pages, " \u00B7 ", total, " items"] }), _jsxs("div", { className: "flex gap-1", children: [_jsx("button", { className: "btn-secondary btn-sm", disabled: page <= 0, onClick: () => onPage(page - 1), children: "Previous" }), _jsx("button", { className: "btn-secondary btn-sm", disabled: page >= pages - 1, onClick: () => onPage(page + 1), children: "Next" })] })] }));
}
export function usePagination(items, pageSize = 10) {
    const [page, setPage] = useState(0);
    useEffect(() => { setPage(0); }, [items.length]);
    const pages = Math.max(1, Math.ceil(items.length / pageSize));
    const safePage = Math.min(page, pages - 1);
    return { page: safePage, setPage, pageItems: items.slice(safePage * pageSize, safePage * pageSize + pageSize), pages };
}
// ---------- Stat card ----------
export function StatCard({ label, value, sub, danger }) {
    return (_jsxs("div", { className: "card px-4 py-3", children: [_jsx("p", { className: "text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400", children: label }), _jsx("p", { className: `text-2xl font-semibold mt-1 ${danger ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'}`, children: value }), sub ? _jsx("p", { className: "text-xs text-slate-400 mt-0.5", children: sub }) : null] }));
}
// ---------- Sortable table header ----------
export function SortTh({ label, sortKey, current, direction, onSort }) {
    const active = current === sortKey;
    return (_jsxs("th", { className: "th select-none cursor-pointer", onClick: () => onSort(sortKey), "aria-sort": active ? (direction === 1 ? 'ascending' : 'descending') : undefined, children: [label, " ", active ? (direction === 1 ? '▲' : '▼') : ''] }));
}
export function sortItems(items, sort, get) {
    const copy = [...items];
    copy.sort((a, b) => {
        const va = get(a, sort.key);
        const vb = get(b, sort.key);
        if (va === null || va === undefined || va === '')
            return 1;
        if (vb === null || vb === undefined || vb === '')
            return -1;
        const r = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
        return r * sort.dir;
    });
    return copy;
}
