import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, download, upload } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import {
  ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, SortTh, Spinner, StatusBadge,
  errorMessage, sortItems, usePagination, type SortState,
} from '../components/ui';
import DatePicker from '../components/DatePicker';
import type { DocumentDto, MaintenanceDto, VehicleDto } from '../types/api';
import { FUEL_TYPES, TRANSMISSIONS, VEHICLE_CATEGORIES, VEHICLE_STATUSES } from '../types/api';
import { daysFromNow, fmtDate, fmtMoney, fmtNum, humanize } from '../utils/format';

interface VehicleForm {
  registrationNumber: string; vin: string; manufacturer: string; model: string; productionYear: string;
  category: string; color: string; fuelType: string; transmission: string; seats: string; mileage: string;
  engineCapacityCc: string; purchaseDate: string; purchasePrice: string; dailyRentalPrice: string;
  weeklyRentalPrice: string; monthlyRentalPrice: string; description: string; status: string;
  registrationExpirationDate: string; insuranceExpirationDate: string; inspectionExpirationDate: string;
  nextMaintenanceDate: string; nextMaintenanceMileage: string;
}

const EMPTY_FORM: VehicleForm = {
  registrationNumber: '', vin: '', manufacturer: '', model: '', productionYear: '', category: 'SEDAN', color: '',
  fuelType: 'PETROL', transmission: 'AUTOMATIC', seats: '', mileage: '', engineCapacityCc: '', purchaseDate: '',
  purchasePrice: '', dailyRentalPrice: '', weeklyRentalPrice: '', monthlyRentalPrice: '', description: '',
  status: 'AVAILABLE', registrationExpirationDate: '', insuranceExpirationDate: '', inspectionExpirationDate: '',
  nextMaintenanceDate: '', nextMaintenanceMileage: '',
};

function toForm(v: VehicleDto): VehicleForm {
  return {
    registrationNumber: v.registrationNumber, vin: v.vin || '', manufacturer: v.manufacturer, model: v.model,
    productionYear: v.productionYear?.toString() || '', category: v.category || 'SEDAN', color: v.color || '',
    fuelType: v.fuelType || 'PETROL', transmission: v.transmission || 'AUTOMATIC', seats: v.seats?.toString() || '',
    mileage: v.mileage?.toString() || '', engineCapacityCc: v.engineCapacityCc?.toString() || '',
    purchaseDate: v.purchaseDate || '', purchasePrice: v.purchasePrice?.toString() || '',
    dailyRentalPrice: v.dailyRentalPrice?.toString() || '', weeklyRentalPrice: v.weeklyRentalPrice?.toString() || '',
    monthlyRentalPrice: v.monthlyRentalPrice?.toString() || '', description: v.description || '',
    status: v.status, registrationExpirationDate: v.registrationExpirationDate || '',
    insuranceExpirationDate: v.insuranceExpirationDate || '', inspectionExpirationDate: v.inspectionExpirationDate || '',
    nextMaintenanceDate: v.nextMaintenanceDate || '', nextMaintenanceMileage: v.nextMaintenanceMileage?.toString() || '',
  };
}

function num(v: string): number | null { const n = Number(v); return v === '' || isNaN(n) ? null : n; }

function VehicleFormModal({ open, initial, onClose }: { open: boolean; initial: VehicleDto | null; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState<VehicleForm>(EMPTY_FORM);
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setForm(initial ? toForm(initial) : EMPTY_FORM); setError(''); } }, [open, initial]);
  const set = (k: keyof VehicleForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        registrationNumber: form.registrationNumber.trim(), vin: form.vin || null,
        manufacturer: form.manufacturer.trim(), model: form.model.trim(),
        productionYear: num(form.productionYear), category: form.category || null, color: form.color || null,
        fuelType: form.fuelType || null, transmission: form.transmission || null,
        seats: num(form.seats), mileage: num(form.mileage), engineCapacityCc: num(form.engineCapacityCc),
        purchaseDate: form.purchaseDate || null, purchasePrice: num(form.purchasePrice),
        dailyRentalPrice: num(form.dailyRentalPrice), weeklyRentalPrice: num(form.weeklyRentalPrice),
        monthlyRentalPrice: num(form.monthlyRentalPrice), description: form.description || null,
        status: form.status || null,
        registrationExpirationDate: form.registrationExpirationDate || null,
        insuranceExpirationDate: form.insuranceExpirationDate || null,
        inspectionExpirationDate: form.inspectionExpirationDate || null,
        nextMaintenanceDate: form.nextMaintenanceDate || null,
        nextMaintenanceMileage: num(form.nextMaintenanceMileage),
      };
      return initial ? api.put<VehicleDto>(`/api/vehicles/${initial.id}`, body) : api.post<VehicleDto>('/api/vehicles', body);
    },
    onSuccess: () => { toast(initial ? 'Vehicle updated.' : 'Vehicle added.', 'success'); qc.invalidateQueries({ queryKey: ['vehicles'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); onClose(); },
    onError: (e) => setError(errorMessage(e)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.registrationNumber.trim() || !form.manufacturer.trim() || !form.model.trim()) { setError('Registration, manufacturer and model are required.'); return; }
    if (num(form.dailyRentalPrice) === null) { setError('Daily rental price is required.'); return; }
    save.mutate();
  };

  return (
    <Modal open={open} title={initial ? `Edit ${initial.registrationNumber}` : 'Add vehicle'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid sm:grid-cols-2 gap-3">
        <Field label="Registration number *"><input className="input" value={form.registrationNumber} onChange={set('registrationNumber')} required /></Field>
        <Field label="VIN / chassis"><input className="input" value={form.vin} onChange={set('vin')} /></Field>
        <Field label="Manufacturer *"><input className="input" value={form.manufacturer} onChange={set('manufacturer')} required /></Field>
        <Field label="Model *"><input className="input" value={form.model} onChange={set('model')} required /></Field>
        <Field label="Production year"><input className="input" type="number" min="1900" max="2100" value={form.productionYear} onChange={set('productionYear')} /></Field>
        <Field label="Category">
          <select className="select" value={form.category} onChange={set('category')}>
            {VEHICLE_CATEGORIES.map((c) => <option key={c} value={c}>{humanize(c)}</option>)}
          </select>
        </Field>
        <Field label="Color"><input className="input" value={form.color} onChange={set('color')} /></Field>
        <Field label="Fuel type">
          <select className="select" value={form.fuelType} onChange={set('fuelType')}>
            {FUEL_TYPES.map((c) => <option key={c} value={c}>{humanize(c)}</option>)}
          </select>
        </Field>
        <Field label="Transmission">
          <select className="select" value={form.transmission} onChange={set('transmission')}>
            {TRANSMISSIONS.map((c) => <option key={c} value={c}>{humanize(c)}</option>)}
          </select>
        </Field>
        <Field label="Seats"><input className="input" type="number" min="1" value={form.seats} onChange={set('seats')} /></Field>
        <Field label="Mileage (km)"><input className="input" type="number" min="0" value={form.mileage} onChange={set('mileage')} /></Field>
        <Field label="Engine capacity (cc)"><input className="input" type="number" min="0" value={form.engineCapacityCc} onChange={set('engineCapacityCc')} /></Field>
        <Field label="Purchase date"><DatePicker value={form.purchaseDate} onChange={(v) => setForm((f) => ({ ...f, purchaseDate: v }))} /></Field>
        <Field label="Purchase price"><input className="input" type="number" step="0.01" min="0" value={form.purchasePrice} onChange={set('purchasePrice')} /></Field>
        <Field label="Daily rental price *"><input className="input" type="number" step="0.01" min="0" value={form.dailyRentalPrice} onChange={set('dailyRentalPrice')} required /></Field>
        <Field label="Weekly rental price" hint="Blank = 7 × daily rate."><input className="input" type="number" step="0.01" min="0" value={form.weeklyRentalPrice} onChange={set('weeklyRentalPrice')} /></Field>
        <Field label="Monthly rental price" hint="Blank = 30 × daily rate."><input className="input" type="number" step="0.01" min="0" value={form.monthlyRentalPrice} onChange={set('monthlyRentalPrice')} /></Field>
        <Field label="Status">
          <select className="select" value={form.status} onChange={set('status')}>
            {VEHICLE_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
          </select>
        </Field>
        <Field label="Registration expires"><DatePicker value={form.registrationExpirationDate} onChange={(v) => setForm((f) => ({ ...f, registrationExpirationDate: v }))} /></Field>
        <Field label="Insurance expires"><DatePicker value={form.insuranceExpirationDate} onChange={(v) => setForm((f) => ({ ...f, insuranceExpirationDate: v }))} /></Field>
        <Field label="Inspection expires"><DatePicker value={form.inspectionExpirationDate} onChange={(v) => setForm((f) => ({ ...f, inspectionExpirationDate: v }))} /></Field>
        <Field label="Next maintenance"><DatePicker value={form.nextMaintenanceDate} onChange={(v) => setForm((f) => ({ ...f, nextMaintenanceDate: v }))} /></Field>
        <Field label="Next maintenance mileage"><input className="input" type="number" min="0" value={form.nextMaintenanceMileage} onChange={set('nextMaintenanceMileage')} /></Field>
        <div className="sm:col-span-2">
          <Field label="Description"><textarea className="input" rows={2} value={form.description} onChange={set('description')} /></Field>
        </div>
        {error ? <p className="sm:col-span-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save vehicle'}</button>
        </div>
      </form>
    </Modal>
  );
}

function DocUpload({ title, onUpload }: { title: string; onUpload: (file: File, type: string, exp: string) => Promise<void> }) {
  const toast = useToast();
  const [type, setType] = useState('OTHER');
  const [exp, setExp] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-wrap items-end gap-2 mt-3">
      <Field label={`${title} type`}>
        <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="REGISTRATION">Registration</option>
          <option value="INSURANCE">Insurance</option>
          <option value="INSPECTION">Technical inspection</option>
          <option value="IDENTITY">Identity document</option>
          <option value="DRIVING_LICENSE">Driving license</option>
          <option value="OTHER">Other</option>
        </select>
      </Field>
      <Field label="Expiration (optional)"><DatePicker value={exp} onChange={setExp} /></Field>
      <label className="btn-secondary cursor-pointer">
        {busy ? 'Uploading…' : `Upload ${title.toLowerCase()}`}
        <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={busy}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setBusy(true);
            try { await onUpload(f, type, exp); toast('File uploaded.', 'success'); }
            catch (err) { toast(errorMessage(err), 'error'); }
            finally { setBusy(false); }
          }} />
      </label>
    </div>
  );
}

function VehicleDetail({ vehicle, onClose, onEdit }: { vehicle: VehicleDto; onClose: () => void; onEdit: (v: VehicleDto) => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'details' | 'photos' | 'documents' | 'rentals' | 'maintenance' | 'revenue'>('details');
  const nowId = vehicle.id;
  const photosQ = useQuery<{ id: number; fileName: string; primaryImage: boolean }[]>({
    queryKey: ['vehicle-photos', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/photos`), enabled: tab === 'photos',
  });
  const docsQ = useQuery<DocumentDto[]>({
    queryKey: ['vehicle-docs', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/documents`), enabled: tab === 'documents',
  });
  const rentalsQ = useQuery<{ id: number; code: string; customerName: string; startAt: string; status: string; totalAmount: number }[]>({
    queryKey: ['vehicle-rentals', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/rentals`), enabled: tab === 'rentals',
  });
  const maintQ = useQuery<MaintenanceDto[]>({
    queryKey: ['vehicle-maint', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/maintenance`), enabled: tab === 'maintenance',
  });
  const revenueQ = useQuery<Record<string, unknown>>({
    queryKey: ['vehicle-revenue', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/revenue`), enabled: tab === 'revenue',
  });

  const refreshAll = () => { qc.invalidateQueries({ queryKey: ['vehicles'] }); qc.invalidateQueries({ queryKey: ['vehicle-photos', nowId] }); qc.invalidateQueries({ queryKey: ['vehicle-docs', nowId] }); };

  return (
    <Modal open title={`${vehicle.manufacturer} ${vehicle.model} · ${vehicle.registrationNumber}`} onClose={onClose} wide>
      <div className="flex flex-wrap gap-1 mb-4" role="tablist">
        {(['details', 'photos', 'documents', 'rentals', 'maintenance', 'revenue'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setTab(t)}>
            {humanize(t)}
          </button>
        ))}
        <button className="btn-ghost btn-sm ml-auto" onClick={() => onEdit(vehicle)}>Edit vehicle</button>
      </div>

      {tab === 'details' ? (
        <div>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
            <p><span className="text-slate-400">Status:</span> <StatusBadge status={vehicle.status} />{vehicle.archived ? ' (archived)' : ''}</p>
            <p><span className="text-slate-400">Category:</span> {humanize(vehicle.category)}</p>
            <p><span className="text-slate-400">Year:</span> {vehicle.productionYear || '—'}</p>
            <p><span className="text-slate-400">Color:</span> {vehicle.color || '—'}</p>
            <p><span className="text-slate-400">Fuel / transmission:</span> {humanize(vehicle.fuelType)} · {humanize(vehicle.transmission)}</p>
            <p><span className="text-slate-400">Seats / engine:</span> {vehicle.seats || '—'} · {vehicle.engineCapacityCc ? `${vehicle.engineCapacityCc} cc` : '—'}</p>
            <p><span className="text-slate-400">Mileage:</span> {fmtNum(vehicle.mileage)} km</p>
            <p><span className="text-slate-400">VIN:</span> {vehicle.vin || '—'}</p>
            <p><span className="text-slate-400">Daily / weekly / monthly:</span> {fmtMoney(vehicle.dailyRentalPrice)} · {fmtMoney(vehicle.weeklyRentalPrice)} · {fmtMoney(vehicle.monthlyRentalPrice)}</p>
            <p><span className="text-slate-400">Purchase:</span> {fmtDate(vehicle.purchaseDate)} · {fmtMoney(vehicle.purchasePrice)}</p>
            <p><span className="text-slate-400">Registration expires:</span> {fmtDate(vehicle.registrationExpirationDate)}</p>
            <p><span className="text-slate-400">Insurance expires:</span> {fmtDate(vehicle.insuranceExpirationDate)}</p>
            <p><span className="text-slate-400">Inspection expires:</span> {fmtDate(vehicle.inspectionExpirationDate)}</p>
            <p><span className="text-slate-400">Next maintenance:</span> {fmtDate(vehicle.nextMaintenanceDate)}{vehicle.nextMaintenanceMileage ? ` at ${fmtNum(vehicle.nextMaintenanceMileage)} km` : ''}</p>
          </div>
          {vehicle.description ? <p className="text-sm mt-3 text-slate-600 dark:text-slate-300">{vehicle.description}</p> : null}
          {(vehicle.imagePaths || []).length ? (
            <div className="mt-3">
              <p className="label">Photos on file: {vehicle.imagePaths.length} (see Photos tab to preview/download)</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'photos' ? (
        <div>
          {photosQ.isLoading ? <Spinner /> : (photosQ.data || []).length === 0 ? <EmptyState title="No photos yet" hint="Upload PNG/JPG/WebP/PDF up to 10 MB." /> : (
            <ul className="grid sm:grid-cols-2 gap-2">
              {(photosQ.data || []).map((ph) => (
                <li key={ph.id} className="flex items-center justify-between gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-700">
                  <span className="text-sm truncate">{ph.fileName}{ph.primaryImage ? ' · primary' : ''}</span>
                  <button className="btn-secondary btn-sm shrink-0" onClick={() => download(`/api/documents/vehicle-photo/${ph.id}`, ph.fileName).catch((e) => toast(errorMessage(e), 'error'))}>Preview / download</button>
                </li>
              ))}
            </ul>
          )}
          <DocUpload title="Photo" onUpload={async (file) => {
            const fd = new FormData(); fd.append('file', file);
            await upload(`/api/vehicles/${nowId}/photos`, fd); refreshAll();
          }} />
        </div>
      ) : null}

      {tab === 'documents' ? (
        <div>
          {docsQ.isLoading ? <Spinner /> : (docsQ.data || []).length === 0 ? <EmptyState title="No documents yet" /> : (
            <table className="w-full">
              <thead><tr><th className="th">Type</th><th className="th">File</th><th className="th">Expires</th><th className="th" /></tr></thead>
              <tbody>
                {(docsQ.data || []).map((doc) => (
                  <tr key={doc.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="td">{humanize(doc.documentType)}</td>
                    <td className="td">{doc.fileName}</td>
                    <td className="td">{fmtDate(doc.expirationDate)}</td>
                    <td className="td text-right"><button className="btn-secondary btn-sm" onClick={() => download(`/api/documents/vehicle/${doc.id}`, doc.fileName).catch((e) => toast(errorMessage(e), 'error'))}>Download</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <DocUpload title="Document" onUpload={async (file, type, exp) => {
            const fd = new FormData(); fd.append('file', file); fd.append('documentType', type); if (exp) fd.append('expirationDate', exp);
            await upload(`/api/vehicles/${nowId}/documents`, fd); refreshAll();
          }} />
        </div>
      ) : null}

      {tab === 'rentals' ? (
        rentalsQ.isLoading ? <Spinner /> : (rentalsQ.data || []).length === 0 ? <EmptyState title="No rentals yet" /> : (
          <table className="w-full"><thead><tr><th className="th">Code</th><th className="th">Customer</th><th className="th">Start</th><th className="th">Status</th><th className="th text-right">Total</th></tr></thead>
            <tbody>{(rentalsQ.data || []).map((r) => (
              <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="td">{r.code}</td><td className="td">{r.customerName}</td><td className="td">{fmtDate(r.startAt)}</td>
                <td className="td"><StatusBadge status={r.status} /></td><td className="td text-right">{fmtMoney(r.totalAmount)}</td>
              </tr>))}</tbody></table>
        )
      ) : null}

      {tab === 'maintenance' ? (
        maintQ.isLoading ? <Spinner /> : (maintQ.data || []).length === 0 ? <EmptyState title="No maintenance records" /> : (
          <table className="w-full"><thead><tr><th className="th">Type</th><th className="th">Date</th><th className="th">Status</th><th className="th text-right">Cost</th></tr></thead>
            <tbody>{(maintQ.data || []).map((m) => (
              <tr key={m.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="td">{m.maintenanceType}</td><td className="td">{fmtDate(m.performedDate)}</td>
                <td className="td"><StatusBadge status={m.status} /></td><td className="td text-right">{fmtMoney(m.cost)}</td>
              </tr>))}</tbody></table>
        )
      ) : null}

      {tab === 'revenue' ? (
        revenueQ.isLoading ? <Spinner /> : revenueQ.isError ? <ErrorState message={errorMessage(revenueQ.error)} onRetry={() => revenueQ.refetch()} /> : (
          <div className="text-sm space-y-1 text-slate-600 dark:text-slate-300">
            {Object.entries(revenueQ.data || {}).map(([k, v]) => (
              <p key={k}><span className="text-slate-400">{humanize(k)}:</span> {typeof v === 'number' ? fmtMoney(v) : String(v)}</p>
            ))}
          </div>
        )
      ) : null}
    </Modal>
  );
}

export default function VehiclesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER']);
  const [search, setSearch] = useState(params.get('search') || '');
  const [status, setStatus] = useState(params.get('status') || '');
  const [category, setCategory] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [sort, setSort] = useState<SortState>({ key: 'label', dir: 1 });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VehicleDto | null>(null);
  const [detail, setDetail] = useState<VehicleDto | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<VehicleDto | null>(null);

  useEffect(() => { setSearch(params.get('search') || ''); setStatus(params.get('status') || ''); }, [params]);

  const vehiclesQ = useQuery<VehicleDto[]>({
    queryKey: ['vehicles', showArchived],
    queryFn: () => api.get<VehicleDto[]>(`/api/vehicles${showArchived ? '?includeArchived=true' : ''}`),
    placeholderData: keepPreviousData,
  });

  const deduped = vehiclesQ.data || [];

  const filtered = deduped.filter((v) =>
    (!search || `${v.manufacturer} ${v.model} ${v.registrationNumber} ${v.vin || ''}`.toLowerCase().includes(search.toLowerCase())) &&
    (!status || v.status === status) &&
    (!category || v.category === category) &&
    (showArchived || !v.archived));
  const sorted = sortItems(filtered, sort, (v, k) => {
    switch (k) {
      case 'label': return `${v.manufacturer} ${v.model}`;
      case 'price': return v.dailyRentalPrice;
      case 'mileage': return v.mileage;
      case 'reg': return v.registrationNumber;
      default: return v.manufacturer;
    }
  });
  const { page, setPage, pageItems } = usePagination(sorted, 10);

  const onSort = (k: string) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 1 ? -1 : 1 } : { key: k, dir: 1 }));
  const invalidate = () => { qc.invalidateQueries({ queryKey: ['vehicles'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); };

  const archiveMut = useMutation({
    mutationFn: (v: VehicleDto) => api.post(`/api/vehicles/${v.id}/${v.archived ? 'restore' : 'archive'}`),
    onSuccess: (_d, v) => { toast(v.archived ? 'Vehicle restored.' : 'Vehicle archived.', 'success'); invalidate(); setArchiveTarget(null); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const statusMut = useMutation({
    mutationFn: (args: { id: number; status: string }) => api.post(`/api/vehicles/${args.id}/status`, { status: args.status }),
    onSuccess: () => { toast('Vehicle status updated.', 'success'); invalidate(); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <div>
      <PageHeader title="Vehicles" subtitle="Fleet, pricing and documents"
        actions={canEdit ? <button className="btn-primary" onClick={() => { setEditing(null); setFormOpen(true); }}>Add vehicle</button> : undefined} />

      <div className="card p-3 mb-4 flex flex-wrap gap-2 items-end">
        <div className="flex-1 min-w-[180px]">
          <label className="label">Search</label>
          <input className="input" placeholder="Make, model, registration, VIN…" value={search} onChange={(e) => { setSearch(e.target.value); setParams((p) => { const n = new URLSearchParams(p); if (e.target.value) n.set('search', e.target.value); else n.delete('search'); return n; }, { replace: true }); }} />
        </div>
        <Field label="Status">
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {VEHICLE_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
          </select>
        </Field>
        <Field label="Category">
          <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {VEHICLE_CATEGORIES.map((c) => <option key={c} value={c}>{humanize(c)}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm pb-2 text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived
        </label>
      </div>

      {vehiclesQ.isLoading ? <Spinner /> : vehiclesQ.isError ? <ErrorState message={errorMessage(vehiclesQ.error)} onRetry={() => vehiclesQ.refetch()} /> : sorted.length === 0 ? (
        <div className="card"><EmptyState title="No vehicles match these filters" hint="Add a vehicle or clear the filters." /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <SortTh label="Vehicle" sortKey="label" current={sort.key} direction={sort.dir} onSort={onSort} />
              <SortTh label="Registration" sortKey="reg" current={sort.key} direction={sort.dir} onSort={onSort} />
              <th className="th">Category</th><th className="th">Status</th>
              <SortTh label="Daily price" sortKey="price" current={sort.key} direction={sort.dir} onSort={onSort} />
              <SortTh label="Mileage" sortKey="mileage" current={sort.key} direction={sort.dir} onSort={onSort} />
              <th className="th">Expiries</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody>
              {pageItems.map((v) => {
                const soon = [v.insuranceExpirationDate, v.registrationExpirationDate, v.inspectionExpirationDate, v.nextMaintenanceDate]
                  .map(daysFromNow).filter((x): x is number => x !== null && x <= 30 && x >= -365);
                return (
                  <tr key={v.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="td font-medium">{v.manufacturer} {v.model}{v.productionYear ? ` (${v.productionYear})` : ''}</td>
                    <td className="td">{v.registrationNumber}</td>
                    <td className="td">{humanize(v.category)}</td>
                    <td className="td"><StatusBadge status={v.status} />{v.archived ? <span className="text-xs text-slate-400 ml-1">archived</span> : null}</td>
                    <td className="td">{fmtMoney(v.dailyRentalPrice)}</td>
                    <td className="td">{fmtNum(v.mileage)}</td>
                    <td className="td">{soon.length ? <span className="text-amber-700 dark:text-amber-300 text-xs font-medium">Due within 30 days</span> : <span className="text-slate-400 text-xs">—</span>}</td>
                    <td className="td">
                      <div className="flex gap-1 justify-end flex-wrap">
                        <button className="btn-secondary btn-sm" onClick={() => setDetail(v)}>View</button>
                        {canEdit ? <button className="btn-secondary btn-sm" onClick={() => { setEditing(v); setFormOpen(true); }}>Edit</button> : null}
                        {canEdit ? (
                          <select className="select !w-auto !py-1 text-xs" value={v.status} aria-label="Change status"
                            onChange={(e) => statusMut.mutate({ id: v.id, status: e.target.value })}>
                            {VEHICLE_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
                          </select>
                        ) : null}
                        {canEdit ? <button className="btn-ghost btn-sm" onClick={() => setArchiveTarget(v)}>{v.archived ? 'Restore' : 'Archive'}</button> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={10} total={sorted.length} onPage={setPage} />

      <VehicleFormModal open={formOpen} initial={editing} onClose={() => setFormOpen(false)} />
      {detail ? <VehicleDetail vehicle={detail} onClose={() => setDetail(null)} onEdit={(v) => { setDetail(null); setEditing(v); setFormOpen(true); }} /> : null}
      <ConfirmDialog open={!!archiveTarget} title={archiveTarget?.archived ? 'Restore vehicle?' : 'Archive vehicle?'}
        message={archiveTarget?.archived ? `${archiveTarget.registrationNumber} will become available again.` : `${archiveTarget?.registrationNumber} will be archived and hidden from bookings. History is preserved.`}
        confirmLabel={archiveTarget?.archived ? 'Restore' : 'Archive'} danger={!archiveTarget?.archived} busy={archiveMut.isPending}
        onCancel={() => setArchiveTarget(null)} onConfirm={() => archiveTarget && archiveMut.mutate(archiveTarget)} />
    </div>
  );
}
