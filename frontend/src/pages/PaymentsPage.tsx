import React, { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, download } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import { EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, Spinner, errorMessage, usePagination } from '../components/ui';
import { DateTimePicker } from '../components/DatePicker';
import type { CustomerDto, PaymentDto, RentalDto } from '../types/api';
import { PAYMENT_METHODS, PAYMENT_TYPES } from '../types/api';
import { fmtDateTime, fmtMoney, humanize, numOrNull } from '../utils/format';

export function PaymentFormModal({ open, presetRentalId, presetCustomerId, onClose }: {
  open: boolean; presetRentalId?: number; presetCustomerId?: number; onClose: () => void;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [customerId, setCustomerId] = useState('');
  const [rentalId, setRentalId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('CASH');
  const [type, setType] = useState('PARTIAL_PAYMENT');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const customersQ = useQuery<CustomerDto[]>({ queryKey: ['customers'], queryFn: () => api.get<CustomerDto[]>('/api/customers'), enabled: open });
  const rentalsQ = useQuery<RentalDto[]>({ queryKey: ['rentals-payment-picker'], queryFn: () => api.get<RentalDto[]>('/api/rentals'), enabled: open });

  useEffect(() => {
    if (open) {
      setCustomerId(presetCustomerId ? String(presetCustomerId) : '');
      setRentalId(presetRentalId ? String(presetRentalId) : '');
      setAmount(''); setReference(''); setPaidAt(''); setNotes('');
      setMethod('CASH'); setType('PARTIAL_PAYMENT'); setError('');
    }
  }, [open, presetRentalId, presetCustomerId]);

  const rentalsForCustomer = (rentalsQ.data || []).filter((r) => !customerId || String(r.customerId) === customerId);

  const saveMut = useMutation({
    mutationFn: async () => api.post<PaymentDto>('/api/payments', {
      rentalId: rentalId ? Number(rentalId) : null,
      reservationId: null,
      customerId: Number(customerId),
      amount: numOrNull(amount),
      method,
      type,
      reference: reference || null,
      paidAt: paidAt ? `${paidAt.length === 16 ? `${paidAt}:00` : paidAt}` : null,
      notes: notes || null,
    }),
    onSuccess: () => {
      toast('Payment recorded.', 'success');
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['rentals'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['rental-payments'] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal open={open} title="Record payment" onClose={onClose}>
      <form className="grid sm:grid-cols-2 gap-3" onSubmit={(e) => {
        e.preventDefault();
        if (!customerId) { setError('Select a customer.'); return; }
        if (numOrNull(amount) === null || Number(amount) <= 0) { setError('Enter an amount greater than zero.'); return; }
        setError('');
        saveMut.mutate();
      }}>
        <Field label="Customer *">
          <select className="select" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
            <option value="">Select customer…</option>
            {(customersQ.data || []).map((c) => <option key={c.id} value={c.id}>{c.lastName}, {c.firstName}</option>)}
          </select>
        </Field>
        <Field label="Rental (optional)">
          <select className="select" value={rentalId} onChange={(e) => setRentalId(e.target.value)}>
            <option value="">No rental (standalone payment)</option>
            {rentalsForCustomer.map((r) => (
              <option key={r.id} value={r.id}>{r.code} · {r.vehicleLabel} · outstanding {fmtMoney(r.outstandingBalance)}</option>
            ))}
          </select>
        </Field>
        <Field label="Amount *"><input className="input" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
        <Field label="Paid at" hint="Blank = now."><DateTimePicker value={paidAt} onChange={setPaidAt} /></Field>
        <Field label="Method">
          <select className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{humanize(m)}</option>)}
          </select>
        </Field>
        <Field label="Type">
          <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
            {PAYMENT_TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
          </select>
        </Field>
        <Field label="Reference"><input className="input" value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
        <Field label="Notes"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        {error ? <p className="sm:col-span-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Record payment'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function PaymentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const canRecord = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE', 'ACCOUNTANT']);
  const [formOpen, setFormOpen] = useState(false);
  const [filterCustomer, setFilterCustomer] = useState('');
  const [filterType, setFilterType] = useState('');

  const paymentsQ = useQuery<PaymentDto[]>({ queryKey: ['payments'], queryFn: () => api.get<PaymentDto[]>('/api/payments'), placeholderData: keepPreviousData });
  const customersQ = useQuery<CustomerDto[]>({ queryKey: ['customers'], queryFn: () => api.get<CustomerDto[]>('/api/customers') });

  const all = paymentsQ.data || [];
  const filtered = all.filter((p) =>
    (!filterCustomer || String(p.customerId) === filterCustomer) &&
    (!filterType || p.type === filterType));
  const totalReceived = filtered.filter((p) => p.type !== 'REFUND').reduce((s, p) => s + Number(p.amount), 0);
  const { page, setPage, pageItems } = usePagination(filtered, 10);

  return (
    <div>
      <PageHeader title="Payments" subtitle="Customer payments, deposits and refunds (receipts are PDF)"
        actions={canRecord ? <button className="btn-primary" onClick={() => setFormOpen(true)}>Record payment</button> : undefined} />

      <div className="card p-3 mb-4 flex flex-wrap gap-2 items-end">
        <Field label="Customer">
          <select className="select" value={filterCustomer} onChange={(e) => setFilterCustomer(e.target.value)}>
            <option value="">All customers</option>
            {(customersQ.data || []).map((c) => <option key={c.id} value={c.id}>{c.lastName}, {c.firstName}</option>)}
          </select>
        </Field>
        <Field label="Type">
          <select className="select" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">All types</option>
            {PAYMENT_TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
          </select>
        </Field>
        <p className="text-sm text-slate-500 dark:text-slate-400 pb-2">Received (excl. refunds): <strong>{fmtMoney(totalReceived)}</strong></p>
      </div>

      {paymentsQ.isLoading ? <Spinner /> : paymentsQ.isError ? <ErrorState message={errorMessage(paymentsQ.error)} onRetry={() => paymentsQ.refetch()} /> : filtered.length === 0 ? (
        <div className="card"><EmptyState title="No payments match" /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="th">Date</th><th className="th">Customer</th><th className="th">Type</th><th className="th">Method</th>
              <th className="th">Reference</th><th className="th text-right">Amount</th><th className="th text-right">Receipt</th>
            </tr></thead>
            <tbody>
              {pageItems.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="td whitespace-nowrap">{fmtDateTime(p.paidAt)}</td>
                  <td className="td">{p.customerName}</td>
                  <td className="td">{humanize(p.type)}</td>
                  <td className="td">{humanize(p.method)}</td>
                  <td className="td">{p.reference || '—'}</td>
                  <td className={`td text-right font-medium ${p.type === 'REFUND' ? 'text-red-600 dark:text-red-400' : ''}`}>{p.type === 'REFUND' ? '−' : ''}{fmtMoney(p.amount)}</td>
                  <td className="td text-right">
                    <button className="btn-secondary btn-sm" onClick={() => download(`/api/payments/${p.id}/receipt`, `receipt-${p.id}.pdf`).catch((e) => toast(errorMessage(e), 'error'))}>PDF</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={10} total={filtered.length} onPage={setPage} />

      <PaymentFormModal open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}
