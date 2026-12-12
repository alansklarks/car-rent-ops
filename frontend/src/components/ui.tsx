import React, { useEffect, useRef, useState } from 'react';
import { humanize } from '../utils/format';

// ---------- Page header ----------
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">{title}</h1>
        {subtitle ? <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

// ---------- Status badges ----------
const BADGE_STYLES: Record<string, string> = {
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
export function StatusBadge({ status }: { status: string | null | undefined }) {
  if (!status) return <span>—</span>;
  const cls = BADGE_STYLES[status] || 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{humanize(status)}</span>;
}

// ---------- Loading / empty / error states ----------
export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-10 justify-center text-slate-500 dark:text-slate-400" role="status">
      <span className="inline-block h-5 w-5 rounded-full border-2 border-slate-300 border-t-brand-600 animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="py-10 text-center">
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{title}</p>
      {hint ? <p className="text-xs text-slate-400 mt-1">{hint}</p> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card p-4 my-4 border-red-300 bg-red-50 dark:bg-red-950 dark:border-red-800" role="alert">
      <p className="text-sm text-red-700 dark:text-red-300">{message}</p>
      {onRetry ? <button className="btn-secondary btn-sm mt-2" onClick={onRetry}>Retry</button> : null}
    </div>
  );
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}

// ---------- Modal ----------
export function Modal({ open, title, onClose, children, wide }: {
  open: boolean; title: string; onClose: () => void; children: React.ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    // On `window`, not `document`: the DatePicker calendar listens on
    // `document` and stopPropagation()s Escape, so Escape closes only the
    // calendar while it is open instead of the whole dialog (as in hotel-ops).
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => { const el = ref.current && ref.current.querySelector<HTMLElement>('input,select,textarea,button'); if (el) el.focus(); }, 30);
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(t); if (prev && prev.focus) prev.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/50 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div ref={ref} className={`card w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} my-8`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="px-4 py-4">{children}</div>
      </div>
    </div>
  );
}

// ---------- Confirm dialog ----------
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, busy, onCancel, onConfirm }: {
  open: boolean; title: string; message: string; confirmLabel?: string; danger?: boolean; busy?: boolean;
  onCancel: () => void; onConfirm: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
      <div className="flex justify-end gap-2 mt-5">
        <button className="btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
      </div>
    </Modal>
  );
}

// ---------- Form field ----------
export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint ? <p className="text-xs text-slate-400 mt-1">{hint}</p> : null}
    </div>
  );
}

// ---------- Pagination ----------
export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between mt-3 text-sm text-slate-500 dark:text-slate-400">
      <span>Page {page + 1} of {pages} · {total} items</span>
      <div className="flex gap-1">
        <button className="btn-secondary btn-sm" disabled={page <= 0} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="btn-secondary btn-sm" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

export function usePagination<T>(items: T[], pageSize = 10) {
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [items.length]);
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  return { page: safePage, setPage, pageItems: items.slice(safePage * pageSize, safePage * pageSize + pageSize), pages };
}

// ---------- Stat card ----------
export function StatCard({ label, value, sub, danger }: { label: string; value: React.ReactNode; sub?: string; danger?: boolean }) {
  return (
    <div className="card px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`text-2xl font-semibold mt-1 ${danger ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'}`}>{value}</p>
      {sub ? <p className="text-xs text-slate-400 mt-0.5">{sub}</p> : null}
    </div>
  );
}

// ---------- Sortable table header ----------
export function SortTh({ label, sortKey, current, direction, onSort }: {
  label: string; sortKey: string; current: string; direction: 1 | -1; onSort: (k: string) => void;
}) {
  const active = current === sortKey;
  return (
    <th className="th select-none cursor-pointer" onClick={() => onSort(sortKey)} aria-sort={active ? (direction === 1 ? 'ascending' : 'descending') : undefined}>
      {label} {active ? (direction === 1 ? '▲' : '▼') : ''}
    </th>
  );
}

export type SortState = { key: string; dir: 1 | -1 };
export function sortItems<T>(items: T[], sort: SortState, get: (item: T, key: string) => string | number | null | undefined): T[] {
  const copy = [...items];
  copy.sort((a, b) => {
    const va = get(a, sort.key); const vb = get(b, sort.key);
    if (va === null || va === undefined || va === '') return 1;
    if (vb === null || vb === undefined || vb === '') return -1;
    const r = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
    return r * sort.dir;
  });
  return copy;
}
