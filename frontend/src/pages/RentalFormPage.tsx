import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useToast } from '../store/AppStore';
import { ErrorState, Field, PageHeader, Spinner, errorMessage } from '../components/ui';
import type { CustomerDto, RentalDto, ReservationDto, ServiceDto, VehicleDto } from '../types/api';
import { fmtMoney, fromDateTimeInputValue, humanize, numOrNull, toDateTimeInputValue } from '../utils/format';

function nowPlus(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function RentalFormPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const presetReservationId = params.get('reservationId') || '';

  const customersQ = useQuery<CustomerDto[]>({ queryKey: ['customers'], queryFn: () => api.get<CustomerDto[]>('/api/customers') });
  const vehiclesQ = useQuery<VehicleDto[]>({ queryKey: ['vehicles'], queryFn: () => api.get<VehicleDto[]>('/api/vehicles') });
  const servicesQ = useQuery<ServiceDto[]>({ queryKey: ['services-active'], queryFn: () => api.get<ServiceDto[]>('/api/maintenance/services/active') });
  const reservationsQ = useQuery<ReservationDto[]>({ queryKey: ['reservations'], queryFn: () => api.get<ReservationDto[]>('/api/reservations') });
  const presetQ = useQuery<ReservationDto>({
    queryKey: ['reservation', presetReservationId],
    queryFn: () => api.get<ReservationDto>(`/api/reservations/${presetReservationId}`),
    enabled: !!presetReservationId,
  });

  const [reservationId, setReservationId] = useState(presetReservationId);
  const [customerId, setCustomerId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [startAt, setStartAt] = useState(nowPlus(0));
  const [plannedReturnAt, setPlannedReturnAt] = useState(nowPlus(3));
  const [startMileage, setStartMileage] = useState('');
  const [startFuel, setStartFuel] = useState('');
  const [pickupCondition, setPickupCondition] = useState('');
  const [discountAmount, setDiscountAmount] = useState('');
  const [discountPercent, setDiscountPercent] = useState('');
  const [taxRatePercent, setTaxRatePercent] = useState('');
  const [customDailyPrice, setCustomDailyPrice] = useState('');
  const [depositOverride, setDepositOverride] = useState('');
  const [notes, setNotes] = useState('');
  const [serviceQtys, setServiceQtys] = useState<Record<number, number>>({});
  const [error, setError] = useState('');

  const fromReservation = !!reservationId;

  useEffect(() => {
    if (presetQ.data && !editingLocked) {
      const r = presetQ.data;
      setCustomerId(String(r.customerId));
      setVehicleId(String(r.vehicleId));
      setStartAt(toDateTimeInputValue(r.pickupAt));
      setPlannedReturnAt(toDateTimeInputValue(r.returnAt));
      const qtys: Record<number, number> = {};
      (r.services || []).forEach((s) => { qtys[s.serviceId] = s.quantity; });
      setServiceQtys(qtys);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetQ.data]);

  const editingLocked = false;

  const startableReservations = useMemo(
    () => (reservationsQ.data || []).filter((r) => r.status === 'PENDING' || r.status === 'CONFIRMED'),
    [reservationsQ.data],
  );

  const pickReservation = (id: string) => {
    setReservationId(id);
    if (id) navigate(`/rentals/new?reservationId=${id}`, { replace: true });
    else navigate('/rentals/new', { replace: true });
  };

  const selectedCustomer = useMemo(() => (customersQ.data || []).find((c) => String(c.id) === customerId), [customersQ.data, customerId]);
  const licenseWarning = selectedCustomer && !selectedCustomer.drivingLicenseNumber
    ? 'This customer has no driving license on file — the backend will reject the rental until one is added.'
    : selectedCustomer?.drivingLicenseExpirationDate && new Date(selectedCustomer.drivingLicenseExpirationDate) < new Date()
      ? 'This customer’s driving license is expired — the backend will reject the rental.'
      : '';

  const saveMut = useMutation({
    mutationFn: async () => api.post<RentalDto>('/api/rentals', {
      reservationId: fromReservation ? Number(reservationId) : null,
      customerId: Number(customerId),
      vehicleId: Number(vehicleId),
      startAt: fromReservation ? null : fromDateTimeInputValue(startAt),
      plannedReturnAt: fromDateTimeInputValue(plannedReturnAt),
      startMileage: numOrNull(startMileage),
      startFuelLevelPercent: numOrNull(startFuel),
      pickupCondition: pickupCondition || null,
      pickupPhotoPaths: null,
      discountAmount: numOrNull(discountAmount),
      discountPercent: numOrNull(discountPercent),
      taxRatePercent: numOrNull(taxRatePercent),
      customDailyPrice: numOrNull(customDailyPrice),
      depositOverride: numOrNull(depositOverride),
      notes: notes || null,
      services: fromReservation ? null : Object.keys(serviceQtys).filter((k) => (serviceQtys[Number(k)] || 0) > 0)
        .map((k) => ({ serviceId: Number(k), quantity: serviceQtys[Number(k)] })),
    }),
    onSuccess: (r) => {
      toast(`Rental ${r.code} started. Total ${fmtMoney(r.totalAmount)}.`, 'success');
      qc.invalidateQueries({ queryKey: ['rentals'] });
      qc.invalidateQueries({ queryKey: ['reservations'] });
      qc.invalidateQueries({ queryKey: ['vehicles'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/rentals?status=ACTIVE');
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) { setError('Select a customer.'); return; }
    if (!vehicleId) { setError('Select a vehicle.'); return; }
    if (!plannedReturnAt) { setError('Select the planned return date/time.'); return; }
    if (!fromReservation && !startAt) { setError('Select the rental start date/time.'); return; }
    setError('');
    saveMut.mutate();
  };

  if (presetReservationId && presetQ.isLoading) return <Spinner label="Loading reservation…" />;
  if (presetReservationId && presetQ.isError) return <ErrorState message={errorMessage(presetQ.error)} />;

  const bookableVehicles = (vehiclesQ.data || []).filter((v) => !v.archived && v.status !== 'INACTIVE' && v.status !== 'OUT_OF_SERVICE' && v.status !== 'UNDER_MAINTENANCE');

  return (
    <div>
      <PageHeader title="Start rental" subtitle="Convert a confirmed reservation or create a walk-in rental. License, vehicle status and double-booking are verified by the backend."
        actions={<Link className="btn-secondary" to="/rentals">Back to rentals</Link>} />

      <form onSubmit={submit} className="card p-4 grid sm:grid-cols-2 gap-3 max-w-4xl">
        <div className="sm:col-span-2">
          <Field label="Start from reservation (optional)" hint="Choosing a reservation fixes customer, vehicle, start time and pre-agreed pricing; you only set the planned return and handover details.">
            <select className="select" value={reservationId} onChange={(e) => pickReservation(e.target.value)}>
              <option value="">Walk-in rental (no reservation)</option>
              {startableReservations.map((r) => (
                <option key={r.id} value={r.id}>{r.code} · {r.customerName} · {r.vehicleLabel} · {humanize(r.status)} · total {fmtMoney(r.totalAmount)}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Customer *">
          <select className="select" value={customerId} disabled={fromReservation} onChange={(e) => setCustomerId(e.target.value)} required>
            <option value="">Select customer…</option>
            {(customersQ.data || []).map((c) => <option key={c.id} value={c.id}>{c.lastName}, {c.firstName}{c.drivingLicenseNumber ? '' : ' (no license!)'}</option>)}
          </select>
        </Field>
        <Field label="Vehicle *">
          <select className="select" value={vehicleId} disabled={fromReservation} onChange={(e) => setVehicleId(e.target.value)} required>
            <option value="">Select vehicle…</option>
            {bookableVehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.manufacturer} {v.model} · {v.registrationNumber} · {fmtMoney(v.dailyRentalPrice)}/day ({humanize(v.status)})</option>
            ))}
          </select>
        </Field>

        {licenseWarning ? <p className="sm:col-span-2 text-sm text-amber-700 dark:text-amber-300" role="alert">{licenseWarning}</p> : null}

        <Field label="Start (handover) date & time">
          <input className="input" type="datetime-local" value={startAt} disabled={fromReservation} onChange={(e) => setStartAt(e.target.value)} />
        </Field>
        <Field label="Planned return *"><input className="input" type="datetime-local" value={plannedReturnAt} onChange={(e) => setPlannedReturnAt(e.target.value)} required /></Field>
        <Field label="Start mileage (km)"><input className="input" type="number" min="0" value={startMileage} onChange={(e) => setStartMileage(e.target.value)} /></Field>
        <Field label="Fuel level %"><input className="input" type="number" min="0" max="100" value={startFuel} onChange={(e) => setStartFuel(e.target.value)} /></Field>
        <Field label="Pickup condition"><input className="input" value={pickupCondition} onChange={(e) => setPickupCondition(e.target.value)} placeholder="e.g. clean, no visible damage" /></Field>
        <Field label="Discount amount"><input className="input" type="number" step="0.01" min="0" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} /></Field>
        <Field label="Discount %"><input className="input" type="number" step="0.01" min="0" max="100" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} /></Field>
        <Field label="Tax rate %" hint="Blank = reservation/default rate."><input className="input" type="number" step="0.01" min="0" value={taxRatePercent} onChange={(e) => setTaxRatePercent(e.target.value)} /></Field>
        <Field label="Custom daily price"><input className="input" type="number" step="0.01" min="0" value={customDailyPrice} onChange={(e) => setCustomDailyPrice(e.target.value)} /></Field>
        <Field label="Deposit override"><input className="input" type="number" step="0.01" min="0" value={depositOverride} onChange={(e) => setDepositOverride(e.target.value)} /></Field>
        <Field label="Notes"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>

        {!fromReservation ? (
          <div className="sm:col-span-2">
            <p className="label">Additional services</p>
            {(servicesQ.data || []).length === 0 ? (
              <p className="text-sm text-slate-400">No active services configured.</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2">
                {(servicesQ.data || []).map((s) => (
                  <label key={s.id} className="flex items-center gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-700 text-sm">
                    <input type="checkbox" checked={(serviceQtys[s.id] || 0) > 0}
                      onChange={(e) => setServiceQtys((q) => ({ ...q, [s.id]: e.target.checked ? 1 : 0 }))} />
                    <span className="flex-1">{s.name} · {fmtMoney(s.price)}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="sm:col-span-2 text-sm text-slate-500 dark:text-slate-400">Additional services and pricing come from the reservation when converting it (the backend honours the agreed amounts).</p>
        )}

        {error ? <p className="sm:col-span-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <Link className="btn-secondary" to="/rentals">Cancel</Link>
          <button className="btn-primary" disabled={saveMut.isPending}>{saveMut.isPending ? 'Starting…' : 'Start rental'}</button>
        </div>
      </form>
    </div>
  );
}
