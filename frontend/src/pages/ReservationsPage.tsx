import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import {
  ConfirmDialog, EmptyState, ErrorState, Modal, PageHeader, Pagination, Spinner, StatusBadge,
  errorMessage, usePagination,
} from '../components/ui';
import type { ReservationDto } from '../types/api';
import { RESERVATION_STATUSES } from '../types/api';
import { fmtDateTime, fmtMoney, humanize } from '../utils/format';

export function ReservationSummary({ r }: { r: ReservationDto }) {
  return (
    <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
      <p><span className="text-slate-400">Code:</span> {r.code}</p>
      <p><span className="text-slate-400">Status:</span> <StatusBadge status={r.status} /></p>
      <p><span className="text-slate-400">Customer:</span> {r.customerName}</p>
      <p><span className="text-slate-400">Vehicle:</span> {r.vehicleLabel}</p>
      <p><span className="text-slate-400">Pickup:</span> {fmtDateTime(r.pickupAt)}{r.pickupLocation ? ` · ${r.pickupLocation}` : ''}</p>
      <p><span className="text-slate-400">Return:</span> {fmtDateTime(r.returnAt)}{r.returnLocation ? ` · ${r.returnLocation}` : ''}</p>
      <p><span className="text-slate-400">Daily price:</span> {fmtMoney(r.dailyPriceSnapshot)}</p>
      <p><span className="text-slate-400">Rental amount:</span> {fmtMoney(r.rentalAmount)}</p>
      <p><span className="text-slate-400">Discount:</span> −{fmtMoney(r.discountAmount)}</p>
      <p><span className="text-slate-400">Tax ({r.taxRatePercent}%):</span> {fmtMoney(r.taxAmount)}</p>
      <p><span className="text-slate-400">Services:</span> {fmtMoney(r.servicesTotal)}</p>
      <p><span className="text-slate-400">Deposit:</span> {fmtMoney(r.depositAmount)}</p>
      <p><span className="text-slate-400">Total:</span> <strong>{fmtMoney(r.totalAmount)}</strong></p>
      <p><span className="text-slate-400">Created:</span> {fmtDateTime(r.createdAt)}</p>
      {(r.services || []).length ? (
        <p className="sm:col-span-2"><span className="text-slate-400">Additional services:</span> {r.services.map((s) => `${s.name} ×${s.quantity} (${fmtMoney(s.lineTotal)})`).join(', ')}</p>
      ) : null}
      {r.notes ? <p className="sm:col-span-2"><span className="text-slate-400">Notes:</span> {r.notes}</p> : null}
    </div>
  );
}

export default function ReservationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE']);
  const canDelete = hasRole(user, ['ADMINISTRATOR', 'MANAGER']);
  const [status, setStatus] = useState(params.get('status') || '');
  const [detail, setDetail] = useState<ReservationDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReservationDto | null>(null);

  const reservationsQ = useQuery<ReservationDto[]>({
    queryKey: ['reservations', status],
    queryFn: () => api.get<ReservationDto[]>(`/api/reservations${status ? `?status=${status}` : ''}`),
    placeholderData: keepPreviousData,
  });
  const items = reservationsQ.data || [];
  const { page, setPage, pageItems } = usePagination(items, 10);
  const invalidate = () => { qc.invalidateQueries({ queryKey: ['reservations'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); qc.invalidateQueries({ queryKey: ['vehicles'] }); };

  const statusMut = useMutation({
    mutationFn: (args: { id: number; status: string }) => api.post<ReservationDto>(`/api/reservations/${args.id}/status`, { status: args.status }),
    onSuccess: (_d, a) => { toast(`Reservation marked ${humanize(a.status)}.`, 'success'); invalidate(); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const deleteMut = useMutation({
    mutationFn: (id: number) => api.del(`/api/reservations/${id}`),
    onSuccess: () => { toast('Reservation deleted.', 'success'); invalidate(); setDeleteTarget(null); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  const canStatus = (r: ReservationDto) => r.status !== 'COMPLETED' && r.status !== 'CANCELLED' && r.status !== 'NO_SHOW';

  return (
    <div>
      <PageHeader title="Reservations" subtitle="Bookings, pricing quotes and no-double-booking checks"
        actions={canEdit ? <Link className="btn-primary" to="/reservations/new">New reservation</Link> : undefined} />

      <div className="card p-3 mb-4 flex flex-wrap gap-2 items-end">
        <div>
          <label className="label">Status</label>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {RESERVATION_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
          </select>
        </div>
        <Link className="btn-secondary mb-0.5" to="/calendar">Open calendar</Link>
      </div>

      {reservationsQ.isLoading ? <Spinner /> : reservationsQ.isError ? <ErrorState message={errorMessage(reservationsQ.error)} onRetry={() => reservationsQ.refetch()} /> : items.length === 0 ? (
        <div className="card"><EmptyState title="No reservations found" hint="Create a reservation or change the status filter." /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="th">Code</th><th className="th">Customer</th><th className="th">Vehicle</th>
              <th className="th">Pickup</th><th className="th">Return</th><th className="th text-right">Total</th><th className="th">Status</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody>
              {pageItems.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="td font-medium">{r.code}</td>
                  <td className="td">{r.customerName}</td>
                  <td className="td">{r.vehicleLabel}</td>
                  <td className="td whitespace-nowrap">{fmtDateTime(r.pickupAt)}</td>
                  <td className="td whitespace-nowrap">{fmtDateTime(r.returnAt)}</td>
                  <td className="td text-right">{fmtMoney(r.totalAmount)}</td>
                  <td className="td"><StatusBadge status={r.status} /></td>
                  <td className="td">
                    <div className="flex gap-1 justify-end flex-wrap">
                      <button className="btn-secondary btn-sm" onClick={() => setDetail(r)}>Details</button>
                      {canEdit && r.status !== 'COMPLETED' && r.status !== 'CANCELLED' ? <Link className="btn-secondary btn-sm" to={`/reservations/${r.id}/edit`}>Edit</Link> : null}
                      {canEdit && (r.status === 'PENDING' || r.status === 'CONFIRMED') ? <Link className="btn-primary btn-sm" to={`/rentals/new?reservationId=${r.id}`}>Start rental</Link> : null}
                      {canEdit && canStatus(r) && r.status === 'PENDING' ? <button className="btn-secondary btn-sm" onClick={() => statusMut.mutate({ id: r.id, status: 'CONFIRMED' })}>Confirm</button> : null}
                      {canEdit && canStatus(r) ? <button className="btn-ghost btn-sm" onClick={() => statusMut.mutate({ id: r.id, status: 'CANCELLED' })}>Cancel</button> : null}
                      {canEdit && canStatus(r) ? <button className="btn-ghost btn-sm" onClick={() => statusMut.mutate({ id: r.id, status: 'NO_SHOW' })}>No-show</button> : null}
                      {canDelete ? <button className="btn-ghost btn-sm text-red-600 dark:text-red-400" onClick={() => setDeleteTarget(r)}>Delete</button> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={10} total={items.length} onPage={setPage} />

      <Modal open={!!detail} title={detail ? `Reservation ${detail.code}` : ''} onClose={() => setDetail(null)} wide>
        {detail ? (
          <>
            <ReservationSummary r={detail} />
            <div className="flex flex-wrap gap-2 mt-4">
              {(detail.status === 'PENDING' || detail.status === 'CONFIRMED') && canEdit ? <Link className="btn-primary" to={`/rentals/new?reservationId=${detail.id}`}>Start rental from this reservation</Link> : null}
              {canEdit && detail.status !== 'COMPLETED' && detail.status !== 'CANCELLED' ? <Link className="btn-secondary" to={`/reservations/${detail.id}/edit`}>Edit</Link> : null}
            </div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog open={!!deleteTarget} title="Delete reservation?"
        message={`${deleteTarget?.code} will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete" danger busy={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)} />
    </div>
  );
}
