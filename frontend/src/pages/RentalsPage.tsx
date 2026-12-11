import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, download, upload } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import {
  EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, Spinner, StatusBadge, errorMessage, usePagination,
} from '../components/ui';
import type { PaymentDto, RentalDto } from '../types/api';
import { PAYMENT_METHODS, PAYMENT_TYPES, RENTAL_STATUSES } from '../types/api';
import { fmtDateTime, fmtMoney, fromDateTimeInputValue, humanize, numOrNull, toDateTimeInputValue } from '../utils/format';
import { PaymentFormModal } from './PaymentsPage';

function isOverdue(r: RentalDto): boolean {
  return r.status === 'ACTIVE' && new Date(r.plannedReturnAt) < new Date();
}

export function RentalSummary({ r }: { r: RentalDto }) {
  const row = (k: string, v: React.ReactNode) => (
    <div className="flex justify-between gap-3"><dt className="text-slate-500">{k}</dt><dd className="text-right">{v}</dd></div>
  );
  return (
    <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4">
      <dl className="text-sm space-y-1.5">
        <p className="label">Rental</p>
        {row('Code', r.code)}
        {row('Status', <StatusBadge status={r.status} />)}
        {row('Customer', r.customerName)}
        {row('Vehicle', r.vehicleLabel)}
        {row('Start', fmtDateTime(r.startAt))}
        {row('Planned return', fmtDateTime(r.plannedReturnAt))}
        {row('Actual return', fmtDateTime(r.actualReturnAt))}
        {row('Start mileage / fuel', `${r.startMileage ?? '—'} km · ${r.startFuelLevelPercent ?? '—'}%`)}
        {row('Return mileage / fuel', `${r.returnMileage ?? '—'} km · ${r.returnFuelLevelPercent ?? '—'}%`)}
        {r.pickupCondition ? row('Pickup condition', r.pickupCondition) : null}
        {r.returnCondition ? row('Return condition', r.returnCondition) : null}
      </dl>
      <dl className="text-sm space-y-1.5">
        <p className="label">Charges (backend-calculated)</p>
        {row('Base amount', fmtMoney(r.baseAmount))}
        {row('Services', fmtMoney(r.servicesTotal))}
        {row('Late fee', fmtMoney(r.lateFee))}
        {row('Mileage fee', fmtMoney(r.mileageFee))}
        {row('Fuel fee', fmtMoney(r.fuelFee))}
        {row('Damage fee', fmtMoney(r.damageFee))}
        {row('Additional fee', fmtMoney(r.additionalFee))}
        {row('Discount', `−${fmtMoney(r.discountAmount)}`)}
        {row('Tax', fmtMoney(r.taxAmount))}
        <div className="flex justify-between gap-3 font-semibold border-t border-slate-200 pt-1 dark:border-slate-700">{row('Total', fmtMoney(r.totalAmount))}</div>
        {row('Paid', fmtMoney(r.amountPaid))}
        {row('Deposit (held / applied)', `${fmtMoney(r.depositAmount)} / ${fmtMoney(r.depositApplied)}`)}
        {row('Outstanding', fmtMoney(r.outstandingBalance))}
        {(r.damages || []).length ? row('Damages', r.damages.map((d) => `${d.description} (${fmtMoney(d.cost)})`).join(', ')) : null}
      </dl>
    </div>
  );
}

function RentalDetail({ rental, onClose }: { rental: RentalDto; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { user } = useAuth();
  const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE']);
  const [extendAt, setExtendAt] = useState(toDateTimeInputValue(rental.plannedReturnAt));
  const [showComplete, setShowComplete] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');

  // Complete-rental form state
  const [actualReturnAt, setActualReturnAt] = useState(toDateTimeInputValue(new Date().toISOString()));
  const [returnMileage, setReturnMileage] = useState('');
  const [returnFuel, setReturnFuel] = useState('');
  const [returnCondition, setReturnCondition] = useState('');
  const [damages, setDamages] = useState<{ description: string; cost: string }[]>([]);
  const [additionalFee, setAdditionalFee] = useState('');
  const [depositApplied, setDepositApplied] = useState('');
  const [lateFeePerDay, setLateFeePerDay] = useState('');
  const [mileageFeePerKm, setMileageFeePerKm] = useState('');
  const [includedMileageKm, setIncludedMileageKm] = useState('');
  const [fuelPricePerPercent, setFuelPricePerPercent] = useState('');

  // Inspection form state
  const [inspMileage, setInspMileage] = useState('');
  const [inspFuel, setInspFuel] = useState('');
  const [inspNotes, setInspNotes] = useState('');

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['rentals'] });
    qc.invalidateQueries({ queryKey: ['vehicles'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    qc.invalidateQueries({ queryKey: ['payments'] });
  };

  const paymentsQ = useQuery<PaymentDto[]>({
    queryKey: ['rental-payments', rental.id],
    queryFn: () => api.get<PaymentDto[]>(`/api/payments/by-rental/${rental.id}`),
  });

  const extendMut = useMutation({
    mutationFn: () => api.post<RentalDto>(`/api/rentals/${rental.id}/extend`, { newPlannedReturnAt: fromDateTimeInputValue(extendAt) }),
    onSuccess: () => { toast('Rental extended; charges recalculated.', 'success'); invalidate(); onClose(); },
    onError: (e) => setError(errorMessage(e)),
  });

  const completeMut = useMutation({
    mutationFn: () => api.post<RentalDto>(`/api/rentals/${rental.id}/complete`, {
      actualReturnAt: fromDateTimeInputValue(actualReturnAt),
      returnMileage: numOrNull(returnMileage),
      returnFuelLevelPercent: numOrNull(returnFuel),
      returnCondition: returnCondition || null,
      returnPhotoPaths: null,
      damages: damages.filter((d) => d.description.trim()).map((d) => ({ description: d.description, cost: numOrNull(d.cost) ?? 0 })),
      additionalFee: numOrNull(additionalFee),
      depositApplied: numOrNull(depositApplied),
      lateFeePerDay: numOrNull(lateFeePerDay),
      mileageFeePerKm: numOrNull(mileageFeePerKm),
      includedMileageKm: numOrNull(includedMileageKm),
      fuelPricePerPercent: numOrNull(fuelPricePerPercent),
    }),
    onSuccess: () => { toast('Rental completed. Invoice generated.', 'success'); invalidate(); onClose(); },
    onError: (e) => setError(errorMessage(e)),
  });

  const inspectionMut = useMutation({
    mutationFn: (type: string) => api.post<RentalDto>(`/api/rentals/${rental.id}/inspections/${type}`, {
      mileage: numOrNull(inspMileage), fuelLevelPercent: numOrNull(inspFuel), conditionNotes: inspNotes || null, photoPaths: null, damages: null,
    }),
    onSuccess: () => { toast('Inspection recorded.', 'success'); setInspNotes(''); setInspMileage(''); setInspFuel(''); invalidate(); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  const uploadPhoto = async (file: File, kind: string) => {
    setPhotoBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', kind);
      await upload(`/api/rentals/${rental.id}/photos`, fd);
      toast('Photo uploaded.', 'success');
    } catch (e) { toast(errorMessage(e), 'error'); }
    finally { setPhotoBusy(false); }
  };

  const dl = (path: string, name: string) => download(path, name).catch((e) => toast(errorMessage(e), 'error'));

  return (
    <Modal open wide title={`Rental ${rental.code}${isOverdue(rental) ? ' — OVERDUE' : ''}`} onClose={onClose}>
      <RentalSummary r={rental} />

      <div className="flex flex-wrap gap-2 mt-4">
        <button className="btn-secondary" onClick={() => dl(`/api/rentals/${rental.id}/invoice`, `invoice-${rental.code}.pdf`)}>Invoice PDF</button>
        <button className="btn-secondary" onClick={() => dl(`/api/rentals/${rental.id}/agreement`, `agreement-${rental.code}.pdf`)}>Rental agreement PDF</button>
        {canEdit ? <button className="btn-secondary" onClick={() => setShowPayment(true)}>Record payment</button> : null}
        {rental.status === 'ACTIVE' && canEdit ? <button className="btn-primary" onClick={() => setShowComplete(true)}>Complete rental (return)</button> : null}
      </div>

      <div className="mt-4">
        <p className="label">Payments on this rental</p>
        {paymentsQ.isLoading ? <Spinner label="Loading payments…" /> : (paymentsQ.data || []).length === 0 ? (
          <p className="text-sm text-slate-400">No payments recorded yet.</p>
        ) : (
          <ul className="text-sm space-y-1">
            {(paymentsQ.data || []).map((p) => (
              <li key={p.id} className="flex justify-between gap-2">
                <span>{humanize(p.type)} · {humanize(p.method)}{p.reference ? ` · ${p.reference}` : ''}</span>
                <span>{fmtDateTime(p.paidAt)} · {fmtMoney(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {rental.status === 'ACTIVE' && canEdit ? (
        <>
          <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); extendMut.mutate(); }}>
            <Field label="Extend planned return to"><input className="input" type="datetime-local" value={extendAt} onChange={(e) => setExtendAt(e.target.value)} required /></Field>
            <button className="btn-secondary" disabled={extendMut.isPending}>{extendMut.isPending ? 'Extending…' : 'Extend rental'}</button>
          </form>

          <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-700">
            <p className="label">Record inspection</p>
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Mileage"><input className="input !w-32" type="number" min="0" value={inspMileage} onChange={(e) => setInspMileage(e.target.value)} /></Field>
              <Field label="Fuel %"><input className="input !w-24" type="number" min="0" max="100" value={inspFuel} onChange={(e) => setInspFuel(e.target.value)} /></Field>
              <Field label="Condition notes"><input className="input !w-52" value={inspNotes} onChange={(e) => setInspNotes(e.target.value)} /></Field>
              <button className="btn-secondary" disabled={inspectionMut.isPending} onClick={() => inspectionMut.mutate('PICKUP')}>Pickup check</button>
              <button className="btn-secondary" disabled={inspectionMut.isPending} onClick={() => inspectionMut.mutate('RETURN')}>Return check</button>
              <label className="btn-secondary cursor-pointer">
                {photoBusy ? 'Uploading…' : 'Upload photo'}
                <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={photoBusy}
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) uploadPhoto(f, 'PICKUP'); }} />
              </label>
            </div>
            <p className="text-xs text-slate-400 mt-1">Condition photos are stored with the rental; invoice/agreement PDFs summarize the recorded inspection data.</p>
          </div>
        </>
      ) : null}

      {error ? <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}

      <Modal open={showComplete} title={`Complete rental ${rental.code}`} onClose={() => setShowComplete(false)} wide>
        <form className="grid sm:grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); setError(''); completeMut.mutate(); }}>
          <Field label="Actual return *"><input className="input" type="datetime-local" value={actualReturnAt} onChange={(e) => setActualReturnAt(e.target.value)} required /></Field>
          <Field label="Return mileage (km)"><input className="input" type="number" min="0" value={returnMileage} onChange={(e) => setReturnMileage(e.target.value)} /></Field>
          <Field label="Return fuel level %"><input className="input" type="number" min="0" max="100" value={returnFuel} onChange={(e) => setReturnFuel(e.target.value)} /></Field>
          <Field label="Return condition"><input className="input" value={returnCondition} onChange={(e) => setReturnCondition(e.target.value)} /></Field>
          <Field label="Additional fee"><input className="input" type="number" step="0.01" min="0" value={additionalFee} onChange={(e) => setAdditionalFee(e.target.value)} /></Field>
          <Field label={`Deposit applied (max ${fmtMoney(rental.depositAmount)})`}><input className="input" type="number" step="0.01" min="0" max={rental.depositAmount} value={depositApplied} onChange={(e) => setDepositApplied(e.target.value)} /></Field>
          <Field label="Late fee / day (override)" hint="Blank = % of daily rate (business default)."><input className="input" type="number" step="0.01" min="0" value={lateFeePerDay} onChange={(e) => setLateFeePerDay(e.target.value)} /></Field>
          <Field label="Mileage fee / km (override)"><input className="input" type="number" step="0.01" min="0" value={mileageFeePerKm} onChange={(e) => setMileageFeePerKm(e.target.value)} /></Field>
          <Field label="Included mileage (km, override)" hint="Blank = per-day allowance (business default)."><input className="input" type="number" min="0" value={includedMileageKm} onChange={(e) => setIncludedMileageKm(e.target.value)} /></Field>
          <Field label="Fuel price / % (override)"><input className="input" type="number" step="0.01" min="0" value={fuelPricePerPercent} onChange={(e) => setFuelPricePerPercent(e.target.value)} /></Field>

          <div className="sm:col-span-2">
            <p className="label">New damages</p>
            {damages.map((d, i) => (
              <div key={i} className="flex gap-2 mb-2">
                <input className="input flex-1" placeholder="Damage description" value={d.description}
                  onChange={(e) => setDamages((ds) => ds.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                <input className="input !w-32" type="number" step="0.01" min="0" placeholder="Cost" value={d.cost}
                  onChange={(e) => setDamages((ds) => ds.map((x, j) => (j === i ? { ...x, cost: e.target.value } : x)))} />
                <button type="button" className="btn-ghost" onClick={() => setDamages((ds) => ds.filter((_, j) => j !== i))} aria-label="Remove damage">✕</button>
              </div>
            ))}
            <button type="button" className="btn-secondary btn-sm" onClick={() => setDamages((ds) => [...ds, { description: '', cost: '' }])}>Add damage line</button>
          </div>
          {error ? <p className="sm:col-span-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setShowComplete(false)}>Cancel</button>
            <button className="btn-primary" disabled={completeMut.isPending}>{completeMut.isPending ? 'Completing…' : 'Complete rental & generate invoice'}</button>
          </div>
        </form>
      </Modal>

      <PaymentFormModal open={showPayment} presetRentalId={rental.id} presetCustomerId={rental.customerId} onClose={() => setShowPayment(false)} />
    </Modal>
  );
}

export default function RentalsPage() {
  const { user } = useAuth();
  const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE']);
  const [params, setParams] = useSearchParams();
  const [detail, setDetail] = useState<RentalDto | null>(null);
  const status = params.get('status') || '';
  const overdueOnly = params.get('overdue') === '1';

  const rentalsQ = useQuery<RentalDto[]>({
    queryKey: ['rentals', status, overdueOnly],
    queryFn: () => {
      if (overdueOnly) return api.get<RentalDto[]>('/api/rentals/overdue');
      if (status === 'ACTIVE') return api.get<RentalDto[]>('/api/rentals/active');
      return api.get<RentalDto[]>(`/api/rentals${status ? `?status=${status}` : ''}`);
    },
    placeholderData: keepPreviousData,
  });
  const items = rentalsQ.data || [];
  const { page, setPage, pageItems } = usePagination(items, 10);

  const setFilter = (s: string, od: boolean) => {
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (s) n.set('status', s); else n.delete('status');
      if (od) n.set('overdue', '1'); else n.delete('overdue');
      return n;
    }, { replace: true });
  };

  return (
    <div>
      <PageHeader title="Rentals" subtitle="Active contracts, returns, extensions and invoices"
        actions={canEdit ? <Link className="btn-primary" to="/rentals/new">Start new rental</Link> : undefined} />

      <div className="card p-3 mb-4 flex flex-wrap gap-2 items-end">
        <div>
          <label className="label">Status</label>
          <select className="select" value={overdueOnly ? 'OVERDUE' : status} onChange={(e) => { if (e.target.value === 'OVERDUE') setFilter('', true); else setFilter(e.target.value, false); }}>
            <option value="">All rentals</option>
            <option value="ACTIVE">Active</option>
            <option value="OVERDUE">Overdue only</option>
            {RENTAL_STATUSES.filter((s) => s !== 'ACTIVE').map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
          </select>
        </div>
      </div>

      {rentalsQ.isLoading ? <Spinner /> : rentalsQ.isError ? <ErrorState message={errorMessage(rentalsQ.error)} onRetry={() => rentalsQ.refetch()} /> : items.length === 0 ? (
        <div className="card"><EmptyState title="No rentals found" /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[860px]">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="th">Code</th><th className="th">Customer</th><th className="th">Vehicle</th>
              <th className="th">Start</th><th className="th">Planned return</th>
              <th className="th text-right">Total</th><th className="th text-right">Paid</th><th className="th text-right">Outstanding</th><th className="th">Status</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody>
              {pageItems.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="td font-medium">{r.code}</td>
                  <td className="td">{r.customerName}</td>
                  <td className="td">{r.vehicleLabel}</td>
                  <td className="td whitespace-nowrap">{fmtDateTime(r.startAt)}</td>
                  <td className={`td whitespace-nowrap ${isOverdue(r) ? 'text-red-600 dark:text-red-400 font-medium' : ''}`}>{fmtDateTime(r.plannedReturnAt)}{isOverdue(r) ? ' · OVERDUE' : ''}</td>
                  <td className="td text-right">{fmtMoney(r.totalAmount)}</td>
                  <td className="td text-right">{fmtMoney(r.amountPaid)}</td>
                  <td className="td text-right">{fmtMoney(r.outstandingBalance)}</td>
                  <td className="td"><StatusBadge status={r.status} /></td>
                  <td className="td text-right"><button className="btn-secondary btn-sm" onClick={() => setDetail(r)}>Details</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={10} total={items.length} onPage={setPage} />

      {detail ? <RentalDetail rental={detail} onClose={() => setDetail(null)} /> : null}
    </div>
  );
}
