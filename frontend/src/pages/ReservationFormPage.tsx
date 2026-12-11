import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useToast } from '../store/AppStore';
import { EmptyState, ErrorState, Field, PageHeader, Spinner, errorMessage } from '../components/ui';
import type { CustomerDto, PricingBreakdown, ReservationDto, ServiceDto, VehicleDto } from '../types/api';
import { fmtDateTime, fmtMoney, fromDateTimeInputValue, humanize, numOrNull, toDateTimeInputValue } from '../utils/format';

function offsetInput(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ReservationFormPage() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();

  const customersQ = useQuery<CustomerDto[]>({ queryKey: ['customers'], queryFn: () => api.get<CustomerDto[]>('/api/customers') });
  const vehiclesQ = useQuery<VehicleDto[]>({ queryKey: ['vehicles'], queryFn: () => api.get<VehicleDto[]>('/api/vehicles') });
  const servicesQ = useQuery<ServiceDto[]>({ queryKey: ['services-active'], queryFn: () => api.get<ServiceDto[]>('/api/maintenance/services/active') });
  const existingQ = useQuery<ReservationDto>({
    queryKey: ['reservation', id],
    queryFn: () => api.get<ReservationDto>(`/api/reservations/${id}`),
    enabled: editing,
  });

  const [customerId, setCustomerId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [pickupAt, setPickupAt] = useState(offsetInput(1));
  const [returnAt, setReturnAt] = useState(offsetInput(4));
  const [pickupLocation, setPickupLocation] = useState('');
  const [returnLocation, setReturnLocation] = useState('');
  const [discountAmount, setDiscountAmount] = useState('');
  const [discountPercent, setDiscountPercent] = useState('');
  const [taxRatePercent, setTaxRatePercent] = useState('');
  const [weekendSurchargePercent, setWeekendSurchargePercent] = useState('');
  const [customDailyPrice, setCustomDailyPrice] = useState('');
  const [depositOverride, setDepositOverride] = useState('');
  const [notes, setNotes] = useState('');
  const [serviceQtys, setServiceQtys] = useState<Record<number, number>>({});
  const [error, setError] = useState('');
  const [quote, setQuote] = useState<PricingBreakdown | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);

  useEffect(() => {
    if (existingQ.data) {
      const r = existingQ.data;
      setCustomerId(String(r.customerId));
      setVehicleId(String(r.vehicleId));
      setPickupAt(toDateTimeInputValue(r.pickupAt));
      setReturnAt(toDateTimeInputValue(r.returnAt));
      setPickupLocation(r.pickupLocation || '');
      setReturnLocation(r.returnLocation || '');
      setDiscountAmount(r.discountAmount ? String(r.discountAmount) : '');
      setTaxRatePercent(r.taxRatePercent !== null && r.taxRatePercent !== undefined ? String(r.taxRatePercent) : '');
      setNotes(r.notes || '');
      const qtys: Record<number, number> = {};
      (r.services || []).forEach((s) => { qtys[s.serviceId] = s.quantity; });
      setServiceQtys(qtys);
    }
  }, [existingQ.data]);

  const selectedVehicle = useMemo(
    () => (vehiclesQ.data || []).find((v) => String(v.id) === vehicleId),
    [vehiclesQ.data, vehicleId],
  );

  const buildBody = () => ({
    customerId: Number(customerId),
    vehicleId: Number(vehicleId),
    pickupAt: fromDateTimeInputValue(pickupAt),
    returnAt: fromDateTimeInputValue(returnAt),
    pickupLocation: pickupLocation || null,
    returnLocation: returnLocation || null,
    discountAmount: numOrNull(discountAmount),
    discountPercent: numOrNull(discountPercent),
    taxRatePercent: numOrNull(taxRatePercent),
    weekendSurchargePercent: numOrNull(weekendSurchargePercent),
    customDailyPrice: numOrNull(customDailyPrice),
    depositOverride: numOrNull(depositOverride),
    notes: notes || null,
    services: Object.keys(serviceQtys).filter((k) => (serviceQtys[Number(k)] || 0) > 0)
      .map((k) => ({ serviceId: Number(k), quantity: serviceQtys[Number(k)] })),
  });

  const validate = (): string | null => {
    if (!customerId) return 'Select a customer.';
    if (!vehicleId) return 'Select a vehicle.';
    if (!pickupAt || !returnAt) return 'Select pickup and return date/time.';
    if (new Date(returnAt) <= new Date(pickupAt)) return 'Return must be after pickup.';
    return null;
  };

  const fetchQuote = async () => {
    const v = validate();
    if (v) { setError(v); return; }
    setError('');
    setQuoteBusy(true);
    try {
      const q = await api.post<PricingBreakdown>('/api/reservations/quote', buildBody());
      setQuote(q);
    } catch (e) {
      setError(errorMessage(e));
    } finally { setQuoteBusy(false); }
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const body = buildBody();
      return editing
        ? api.put<ReservationDto>(`/api/reservations/${id}`, body)
        : api.post<ReservationDto>('/api/reservations', body);
    },
    onSuccess: (r) => {
      toast(editing ? 'Reservation updated.' : `Reservation ${r.code} created.`, 'success');
      qc.invalidateQueries({ queryKey: ['reservations'] });
      qc.invalidateQueries({ queryKey: ['vehicles'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/reservations');
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = validate();
    if (v) { setError(v); return; }
    setError('');
    saveMut.mutate();
  };

  if (editing && existingQ.isLoading) return <Spinner />;
  if (editing && existingQ.isError) return <ErrorState message={errorMessage(existingQ.error)} onRetry={() => existingQ.refetch()} />;

  const bookableVehicles = (vehiclesQ.data || []).filter((v) => !v.archived && v.status !== 'INACTIVE' && v.status !== 'OUT_OF_SERVICE');

  return (
    <div>
      <PageHeader title={editing ? `Edit reservation ${existingQ.data?.code || ''}` : 'New reservation'}
        subtitle="All prices are calculated by the backend — this form only collects inputs."
        actions={<Link className="btn-secondary" to="/reservations">Back to reservations</Link>} />

      <form onSubmit={submit} className="card p-4 grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 grid sm:grid-cols-2 gap-3">
          <Field label="Customer *">
            <select className="select" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              <option value="">Select customer…</option>
              {(customersQ.data || []).map((c) => (
                <option key={c.id} value={c.id}>{c.lastName}, {c.firstName}{c.drivingLicenseNumber ? '' : ' (no license!)'}</option>
              ))}
            </select>
          </Field>
          <Field label="Vehicle *">
            <select className="select" value={vehicleId} onChange={(e) => { setVehicleId(e.target.value); setQuote(null); }} required>
              <option value="">Select vehicle…</option>
              {bookableVehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.manufacturer} {v.model} · {v.registrationNumber} · {fmtMoney(v.dailyRentalPrice)}/day ({humanize(v.status)})</option>
              ))}
            </select>
          </Field>
          <Field label="Pickup date & time *"><input className="input" type="datetime-local" value={pickupAt} onChange={(e) => setPickupAt(e.target.value)} required /></Field>
          <Field label="Return date & time *"><input className="input" type="datetime-local" value={returnAt} onChange={(e) => setReturnAt(e.target.value)} required /></Field>
          <Field label="Pickup location"><input className="input" value={pickupLocation} onChange={(e) => setPickupLocation(e.target.value)} /></Field>
          <Field label="Return location"><input className="input" value={returnLocation} onChange={(e) => setReturnLocation(e.target.value)} /></Field>
          <Field label="Discount amount"><input className="input" type="number" step="0.01" min="0" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} /></Field>
          <Field label="Discount %"><input className="input" type="number" step="0.01" min="0" max="100" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} /></Field>
          <Field label="Tax rate %" hint="Blank = business default."><input className="input" type="number" step="0.01" min="0" value={taxRatePercent} onChange={(e) => setTaxRatePercent(e.target.value)} /></Field>
          <Field label="Weekend surcharge %" hint="Blank = business default."><input className="input" type="number" step="0.01" min="0" value={weekendSurchargePercent} onChange={(e) => setWeekendSurchargePercent(e.target.value)} /></Field>
          <Field label="Custom daily price"><input className="input" type="number" step="0.01" min="0" value={customDailyPrice} onChange={(e) => setCustomDailyPrice(e.target.value)} /></Field>
          <Field label="Deposit override" hint="Blank = % of rental (business default)."><input className="input" type="number" step="0.01" min="0" value={depositOverride} onChange={(e) => setDepositOverride(e.target.value)} /></Field>

          <div className="sm:col-span-2">
            <p className="label">Additional services</p>
            {servicesQ.isLoading ? <Spinner label="Loading services…" /> : (servicesQ.data || []).length === 0 ? (
              <p className="text-sm text-slate-400">No active services. Managers can add them under Maintenance → Services catalog.</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2">
                {(servicesQ.data || []).map((s) => (
                  <label key={s.id} className="flex items-center gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-700 text-sm">
                    <input type="checkbox" checked={(serviceQtys[s.id] || 0) > 0}
                      onChange={(e) => setServiceQtys((q) => ({ ...q, [s.id]: e.target.checked ? 1 : 0 }))} />
                    <span className="flex-1">{s.name} · {fmtMoney(s.price)}</span>
                    {(serviceQtys[s.id] || 0) > 0 ? (
                      <input className="input !w-16" type="number" min="1" value={serviceQtys[s.id]}
                        onChange={(e) => setServiceQtys((q) => ({ ...q, [s.id]: Number(e.target.value) || 1 }))} aria-label={`Quantity for ${s.name}`} />
                    ) : null}
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="sm:col-span-2"><Field label="Notes"><textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field></div>
        </div>

        <div className="lg:col-span-1">
          <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700 sticky top-20">
            <h3 className="text-sm font-semibold mb-2">Price quote</h3>
            {selectedVehicle ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                {selectedVehicle.manufacturer} {selectedVehicle.model}: {fmtMoney(selectedVehicle.dailyRentalPrice)}/day
                {selectedVehicle.weeklyRentalPrice ? ` · ${fmtMoney(selectedVehicle.weeklyRentalPrice)}/week` : ''}
                {selectedVehicle.monthlyRentalPrice ? ` · ${fmtMoney(selectedVehicle.monthlyRentalPrice)}/month` : ''}
              </p>
            ) : <p className="text-xs text-slate-400 mb-2">Select a vehicle to see its rates.</p>}
            {pickupAt && returnAt ? <p className="text-xs text-slate-400 mb-2">{fmtDateTime(fromDateTimeInputValue(pickupAt))} → {fmtDateTime(fromDateTimeInputValue(returnAt))}</p> : null}
            <button type="button" className="btn-secondary w-full justify-center mb-2" onClick={fetchQuote} disabled={quoteBusy}>
              {quoteBusy ? 'Calculating…' : 'Calculate quote'}
            </button>
            {quote ? (
              <dl className="text-sm space-y-1">
                <div className="flex justify-between"><dt className="text-slate-500">Billable days</dt><dd>{quote.billableDays}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Rental amount</dt><dd>{fmtMoney(quote.rentalAmount)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Discount</dt><dd>−{fmtMoney(quote.discountAmount)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Services</dt><dd>{fmtMoney(quote.servicesTotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Tax</dt><dd>{fmtMoney(quote.taxAmount)}</dd></div>
                <div className="flex justify-between font-semibold border-t border-slate-200 pt-1 dark:border-slate-700"><dt>Total</dt><dd>{fmtMoney(quote.totalAmount)}</dd></div>
                <div className="flex justify-between text-slate-500"><dt>Deposit required</dt><dd>{fmtMoney(quote.depositAmount)}</dd></div>
              </dl>
            ) : <p className="text-xs text-slate-400">The authoritative quote is calculated by the backend when you save (and by “Calculate quote”).</p>}
          </div>
        </div>

        {error ? <p className="lg:col-span-3 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
        <div className="lg:col-span-3 flex justify-end gap-2">
          <Link className="btn-secondary" to="/reservations">Cancel</Link>
          <button className="btn-primary" disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : editing ? 'Save reservation' : 'Create reservation'}</button>
        </div>
      </form>
      {!customersQ.data?.length && !customersQ.isLoading ? <div className="mt-3"><EmptyState title="No customers yet" hint="Add a customer first — reservations need a customer with a valid driving license." /></div> : null}
    </div>
  );
}
