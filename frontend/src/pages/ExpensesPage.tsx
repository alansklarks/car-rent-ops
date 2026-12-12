import React, { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, Spinner, errorMessage, usePagination } from '../components/ui';
import { DateTimePicker } from '../components/DatePicker';
import type { ExpenseDto, VehicleDto } from '../types/api';
import { EXPENSE_CATEGORIES } from '../types/api';
import { fmtDateTime, fmtMoney, humanize, numOrNull } from '../utils/format';

interface ExpenseForm { category: string; description: string; amount: string; incurredAt: string; vehicleId: string; vendor: string; notes: string; }
const EMPTY: ExpenseForm = { category: 'FUEL', description: '', amount: '', incurredAt: '', vehicleId: '', vendor: '', notes: '' };

function ExpenseModal({ open, initial, onClose }: { open: boolean; initial: ExpenseDto | null; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState<ExpenseForm>(EMPTY);
  const [error, setError] = useState('');
  const vehiclesQ = useQuery<VehicleDto[]>({ queryKey: ['vehicles'], queryFn: () => api.get<VehicleDto[]>('/api/vehicles'), enabled: open });

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(initial ? {
      category: initial.category, description: initial.description || '', amount: String(initial.amount),
      incurredAt: initial.incurredAt ? initial.incurredAt.slice(0, 16) : '',
      vehicleId: initial.vehicleId ? String(initial.vehicleId) : '', vendor: initial.vendor || '', notes: initial.notes || '',
    } : EMPTY);
  }, [open, initial]);

  const set = (k: keyof ExpenseForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const saveMut = useMutation({
    mutationFn: async () => {
      const body = {
        category: form.category.trim(), description: form.description || null, amount: numOrNull(form.amount),
        incurredAt: form.incurredAt ? (form.incurredAt.length === 16 ? `${form.incurredAt}:00` : form.incurredAt) : null,
        vehicleId: form.vehicleId ? Number(form.vehicleId) : null, vendor: form.vendor || null, notes: form.notes || null,
      };
      return initial ? api.put<ExpenseDto>(`/api/expenses/${initial.id}`, body) : api.post<ExpenseDto>('/api/expenses', body);
    },
    onSuccess: () => { toast('Expense saved.', 'success'); qc.invalidateQueries({ queryKey: ['expenses'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); onClose(); },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal open={open} title={initial ? 'Edit expense' : 'Add expense'} onClose={onClose}>
      <form className="grid sm:grid-cols-2 gap-3" onSubmit={(e) => {
        e.preventDefault();
        if (!form.category.trim()) { setError('Category is required.'); return; }
        if (numOrNull(form.amount) === null || Number(form.amount) <= 0) { setError('Enter an amount greater than zero.'); return; }
        setError('');
        saveMut.mutate();
      }}>
        <Field label="Category *">
          <input className="input" list="expense-categories" value={form.category} onChange={set('category')} required />
          <datalist id="expense-categories">{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Amount *"><input className="input" type="number" step="0.01" min="0.01" value={form.amount} onChange={set('amount')} required /></Field>
        <Field label="Date/time" hint="Blank = now."><DateTimePicker value={form.incurredAt} onChange={(v) => setForm((f) => ({ ...f, incurredAt: v }))} /></Field>
        <Field label="Vehicle (optional)">
          <select className="select" value={form.vehicleId} onChange={set('vehicleId')}>
            <option value="">No vehicle</option>
            {(vehiclesQ.data || []).map((v) => <option key={v.id} value={v.id}>{v.manufacturer} {v.model} ({v.registrationNumber})</option>)}
          </select>
        </Field>
        <Field label="Vendor"><input className="input" value={form.vendor} onChange={set('vendor')} /></Field>
        <Field label="Description"><input className="input" value={form.description} onChange={set('description')} /></Field>
        <div className="sm:col-span-2"><Field label="Notes"><input className="input" value={form.notes} onChange={set('notes')} /></Field></div>
        {error ? <p className="sm:col-span-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save expense'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ExpensesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const canCreate = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'ACCOUNTANT']);
  const canDelete = hasRole(user, ['ADMINISTRATOR', 'ACCOUNTANT']);
  const [category, setCategory] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseDto | null>(null);

  const expensesQ = useQuery<ExpenseDto[]>({ queryKey: ['expenses'], queryFn: () => api.get<ExpenseDto[]>('/api/expenses'), placeholderData: keepPreviousData });
  const all = expensesQ.data || [];
  const categories = Array.from(new Set(all.map((e) => e.category))).sort();
  const filtered = all.filter((e) => !category || e.category === category);
  const total = filtered.reduce((s, e) => s + Number(e.amount), 0);
  const { page, setPage, pageItems } = usePagination(filtered, 10);

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.del(`/api/expenses/${id}`),
    onSuccess: () => { toast('Expense deleted.', 'success'); qc.invalidateQueries({ queryKey: ['expenses'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); setDeleteTarget(null); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <div>
      <PageHeader title="Expenses" subtitle="Fuel, maintenance, insurance and operating costs"
        actions={canCreate ? <button className="btn-primary" onClick={() => { setEditing(null); setFormOpen(true); }}>Add expense</button> : undefined} />

      <div className="card p-3 mb-4 flex flex-wrap gap-2 items-end">
        <Field label="Category">
          <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{humanize(c)}</option>)}
          </select>
        </Field>
        <p className="text-sm text-slate-500 dark:text-slate-400 pb-2">Total shown: <strong>{fmtMoney(total)}</strong></p>
        <p className="text-xs text-slate-400 pb-2.5">Completed maintenance automatically creates a MAINTENANCE expense.</p>
      </div>

      {expensesQ.isLoading ? <Spinner /> : expensesQ.isError ? <ErrorState message={errorMessage(expensesQ.error)} onRetry={() => expensesQ.refetch()} /> : filtered.length === 0 ? (
        <div className="card"><EmptyState title="No expenses found" /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="th">Date</th><th className="th">Category</th><th className="th">Description</th><th className="th">Vehicle</th><th className="th">Vendor</th>
              <th className="th text-right">Amount</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody>
              {pageItems.map((e) => (
                <tr key={e.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="td whitespace-nowrap">{fmtDateTime(e.incurredAt)}</td>
                  <td className="td">{humanize(e.category)}</td>
                  <td className="td">{e.description || '—'}</td>
                  <td className="td">{e.vehicleLabel || '—'}</td>
                  <td className="td">{e.vendor || '—'}</td>
                  <td className="td text-right font-medium">{fmtMoney(e.amount)}</td>
                  <td className="td">
                    <div className="flex gap-1 justify-end">
                      {canCreate ? <button className="btn-secondary btn-sm" onClick={() => { setEditing(e); setFormOpen(true); }}>Edit</button> : null}
                      {canDelete ? <button className="btn-ghost btn-sm text-red-600 dark:text-red-400" onClick={() => setDeleteTarget(e)}>Delete</button> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={10} total={filtered.length} onPage={setPage} />

      <ExpenseModal open={formOpen} initial={editing} onClose={() => setFormOpen(false)} />
      <ConfirmDialog open={!!deleteTarget} title="Delete expense?"
        message={`${deleteTarget?.category} expense of ${fmtMoney(deleteTarget?.amount)} will be permanently deleted.`}
        confirmLabel="Delete" danger busy={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)} />
    </div>
  );
}
