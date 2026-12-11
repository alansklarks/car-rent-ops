import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { ErrorState, Modal, PageHeader, Spinner, StatusBadge, errorMessage } from '../components/ui';
import type { ReservationDto, VehicleDto } from '../types/api';
import { fmtDateTime, fmtMoney } from '../utils/format';
import { ReservationSummary } from './ReservationsPage';

type ViewMode = 'month' | 'week' | 'day';

function startOfDay(d: Date): Date { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function addDays(d: Date, n: number): Date { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function sameDay(a: Date, b: Date): boolean { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
// Monday-first week containing d
function weekStart(d: Date): Date {
  const x = startOfDay(d);
  const dow = (x.getDay() + 6) % 7; // Mon=0
  return addDays(x, -dow);
}
function monthStart(d: Date): Date { return new Date(d.getFullYear(), d.getMonth(), 1); }

function toIsoLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
}

export default function CalendarPage() {
  const [mode, setMode] = useState<ViewMode>('month');
  const [anchor, setAnchor] = useState<Date>(() => startOfDay(new Date()));
  const [selected, setSelected] = useState<ReservationDto | null>(null);

  const range = useMemo(() => {
    if (mode === 'day') return { from: startOfDay(anchor), to: addDays(startOfDay(anchor), 1) };
    if (mode === 'week') { const s = weekStart(anchor); return { from: s, to: addDays(s, 7) }; }
    const s = weekStart(monthStart(anchor));
    return { from: s, to: addDays(s, 42) };
  }, [mode, anchor]);

  const reservationsQ = useQuery<ReservationDto[]>({
    queryKey: ['calendar', toIsoLocal(range.from), toIsoLocal(range.to)],
    queryFn: () => api.get<ReservationDto[]>(`/api/reservations/calendar?from=${encodeURIComponent(toIsoLocal(range.from))}&to=${encodeURIComponent(toIsoLocal(range.to))}`),
  });
  const vehiclesQ = useQuery<VehicleDto[]>({ queryKey: ['vehicles'], queryFn: () => api.get<VehicleDto[]>('/api/vehicles') });

  const move = (dir: number) => {
    setAnchor((a) => {
      if (mode === 'day') return addDays(a, dir);
      if (mode === 'week') return addDays(a, dir * 7);
      return new Date(a.getFullYear(), a.getMonth() + dir, 1);
    });
  };

  const reservations = reservationsQ.data || [];
  const onDay = (d: Date) => reservations.filter((r) => {
    const p = new Date(r.pickupAt); const ret = new Date(r.returnAt);
    return startOfDay(p) <= startOfDay(d) && startOfDay(d) < addDays(startOfDay(ret), ret.getHours() === 0 && ret.getMinutes() === 0 ? 0 : 1) && !(sameDay(startOfDay(ret), startOfDay(d)) && ret.getHours() === 0 && ret.getMinutes() === 0);
  });

  const title = mode === 'day'
    ? anchor.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
    : mode === 'week'
      ? `Week of ${weekStart(anchor).toLocaleDateString()} – ${addDays(weekStart(anchor), 6).toLocaleDateString()}`
      : anchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const chip = (r: ReservationDto) => (
    <button key={r.id} onClick={() => setSelected(r)}
      className="block w-full text-left rounded px-1.5 py-1 text-[11px] leading-tight bg-brand-100 text-brand-700 hover:bg-brand-50 dark:bg-slate-700 dark:text-blue-200 dark:hover:bg-slate-600 truncate"
      title={`${r.code} · ${r.customerName} · ${r.vehicleLabel}`}>
      {r.code} · {r.customerName}
    </button>
  );

  return (
    <div>
      <PageHeader title="Reservation calendar" subtitle="Availability and overlapping bookings (double-booking is prevented by the backend)"
        actions={(
          <div className="flex items-center gap-1">
            {(['day', 'week', 'month'] as ViewMode[]).map((m) => (
              <button key={m} className={mode === m ? 'btn-primary btn-sm capitalize' : 'btn-secondary btn-sm capitalize'} onClick={() => setMode(m)}>{m}</button>
            ))}
          </div>
        )} />

      <div className="flex items-center gap-2 mb-3">
        <button className="btn-secondary btn-sm" onClick={() => move(-1)} aria-label="Previous">‹</button>
        <button className="btn-secondary btn-sm" onClick={() => setAnchor(startOfDay(new Date()))}>Today</button>
        <button className="btn-secondary btn-sm" onClick={() => move(1)} aria-label="Next">›</button>
        <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
      </div>

      {reservationsQ.isLoading ? <Spinner /> : reservationsQ.isError ? <ErrorState message={errorMessage(reservationsQ.error)} onRetry={() => reservationsQ.refetch()} /> : (
        <>
          {mode === 'month' ? (
            <div className="card overflow-hidden">
              <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-700">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} className="th text-center">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {Array.from({ length: 42 }, (_, i) => addDays(range.from, i)).map((d, i) => {
                  const inMonth = d.getMonth() === anchor.getMonth();
                  const dayRes = onDay(d);
                  return (
                    <div key={i} className={`min-h-[92px] border-b border-r border-slate-100 dark:border-slate-800 p-1 ${inMonth ? '' : 'opacity-40'} ${sameDay(d, new Date()) ? 'bg-brand-50 dark:bg-slate-800' : ''}`}>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{d.getDate()}</p>
                      <div className="space-y-1">{dayRes.slice(0, 3).map(chip)}{dayRes.length > 3 ? <p className="text-[11px] text-slate-400">+{dayRes.length - 3} more</p> : null}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {mode === 'week' ? (
            <div className="grid md:grid-cols-7 gap-2">
              {Array.from({ length: 7 }, (_, i) => addDays(range.from, i)).map((d, i) => (
                <div key={i} className="card p-2 min-h-[140px]">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {d.toLocaleDateString(undefined, { weekday: 'short' })} {d.getDate()}
                  </p>
                  <div className="space-y-1">{onDay(d).map(chip)}{onDay(d).length === 0 ? <p className="text-xs text-slate-400">Free</p> : null}</div>
                </div>
              ))}
            </div>
          ) : null}

          {mode === 'day' ? (
            <div className="grid lg:grid-cols-3 gap-4">
              <div className="card p-4 lg:col-span-2">
                <h3 className="text-sm font-semibold mb-2">Bookings on this day</h3>
                {onDay(anchor).length === 0 ? <p className="text-sm text-slate-400">No reservations touch this day.</p> : (
                  <ul className="space-y-2">
                    {onDay(anchor).map((r) => (
                      <li key={r.id}>
                        <button className="w-full text-left rounded border border-slate-200 px-3 py-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" onClick={() => setSelected(r)}>
                          <span className="text-sm font-medium">{r.code}</span> <StatusBadge status={r.status} />
                          <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {r.customerName} · {r.vehicleLabel} · {fmtDateTime(r.pickupAt)} → {fmtDateTime(r.returnAt)} · {fmtMoney(r.totalAmount)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="card p-4">
                <h3 className="text-sm font-semibold mb-2">Vehicles free this day</h3>
                {vehiclesQ.isLoading ? <Spinner /> : (
                  <ul className="text-sm space-y-1">
                    {(vehiclesQ.data || []).filter((v) => !v.archived).map((v) => {
                      const busy = reservations.some((r) => r.vehicleId === v.id && onDay(anchor).some((x) => x.id === r.id));
                      return (
                        <li key={v.id} className="flex justify-between gap-2">
                          <span>{v.manufacturer} {v.model} ({v.registrationNumber})</span>
                          <span className={busy ? 'text-red-600 dark:text-red-400 text-xs font-medium' : 'text-emerald-600 dark:text-emerald-400 text-xs font-medium'}>{busy ? 'Booked' : 'Free'}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <Link className="btn-primary btn-sm mt-3 inline-flex" to="/reservations/new">New reservation</Link>
              </div>
            </div>
          ) : null}
        </>
      )}

      <Modal open={!!selected} title={selected ? `Reservation ${selected.code}` : ''} onClose={() => setSelected(null)} wide>
        {selected ? (
          <>
            <ReservationSummary r={selected} />
            <div className="flex gap-2 mt-4">
              <Link className="btn-primary" to={`/rentals/new?reservationId=${selected.id}`}>Start rental</Link>
              <Link className="btn-secondary" to={`/reservations/${selected.id}/edit`}>Edit reservation</Link>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
