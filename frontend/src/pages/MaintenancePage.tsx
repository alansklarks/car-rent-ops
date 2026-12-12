import React, { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, Spinner, StatusBadge, errorMessage, usePagination } from '../components/ui';
import DatePicker from '../components/DatePicker';
import type { MaintenanceDto, ServiceDto, VehicleDto } from '../types/api';
import { MAINTENANCE_TYPES } from '../types/api';
import { fmtDate, fmtMoney, numOrNull } from '../utils/format';

interface MaintForm {
  vehicleId: string; maintenanceType: string; description: string; serviceProvider: string; cost: string;
  performedDate: string; mileage: string; nextMaintenanceDate: string; nextMaintenanceMileage: string; status: string; notes: string;
}
const EMPTY: MaintForm = {
  vehicleId: '', maintenanceType: 'Oil change', description: '', serviceProvider: '', cost: '',
  performedDate: '', mileage: '', nextMaintenanceDate: '', nextMaintenanceMileage: '', status: 'SCHEDULED', notes: '',
};

function MaintModal({ open, initial, onClose }: { open: boolean; initial: MaintenanceDto | null; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState<MaintForm>(EMPTY);
  const [error, setError] = useState('');
  const vehiclesQ = useQuery<VehicleDto[]>({ queryKey: ['vehicles'], queryFn: () => api.get<VehicleDto[]>('/api/vehicles'), enabled: open });

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(initial ? {
      vehicleId: String(initial.vehicleId), maintenanceType: initial.maintenanceType, description: initial.description || '',
      serviceProvider: initial.serviceProvider || '', cost: initial.cost?.toString() || '',
      performedDate: initial.performedDate || '', mileage: initial.mileage?.toString() || '',
      nextMaintenanceDate: initial.nextMaintenanceDate || '', nextMaintenanceMileage: initial.nextMaintenanceMileage?.toString() || '',
      status: initial.status, notes: initial.notes || '',
    } : EMPTY);
  }, [open, initial]);

  const set = (k: keyof MaintForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const saveMut = useMutation({
    mutationFn: async () => {
      const body = {
        vehicleId: Number(form.vehicleId), maintenanceType: form.maintenanceType.trim(), description: form.description || null,
        serviceProvider: form.serviceProvider || null, cost: numOrNull(form.cost),
        performedDate: form.performedDate || null, mileage: numOrNull(form.mileage),
        nextMaintenanceDate: form.nextMaintenanceDate || null, nextMaintenanceMileage: numOrNull(form.nextMaintenanceMileage),
        status: form.status, notes: form.notes || null,
      };
      return initial ? api.put<MaintenanceDto>(`/api/maintenance/${initial.id}`, body) : api.post<MaintenanceDto>('/api/maintenance', body);
    },
    onSuccess: () => { toast('Maintenance saved.', 'success'); qc.invalidateQueries({ queryKey: ['maintenance'] }); qc.invalidateQueries({ queryKey: ['vehicles'] }); onClose(); },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal open={open} title={initial ? 'Edit maintenance record' : 'Add maintenance record'} onClose={onClose} wide>
      <form className="grid sm:grid-cols-2 gap-3" onSubmit={(e) => {
        e.preventDefault();
        if (!form.vehicleId) { setError('Select a vehicle.'); return; }
        if (!form.maintenanceType.trim()) { setError('Maintenance type is required.'); return; }
        setError('');
        saveMut.mutate();
      }}>
        <Field label="Vehicle *">
          <select className="select" value={form.vehicleId} onChange={set('vehicleId')} required>
            <option value="">Select vehicle…</option>
            {(vehiclesQ.data || []).map((v) => <option key={v.id} value={v.id}>{v.manufacturer} {v.model} ({v.registrationNumber})</option>)}
          </select>
        </Field>
        <Field label="Type *">
          <input className="input" list="maint-types" value={form.maintenanceType} onChange={set('maintenanceType')} required />
          <datalist id="maint-types">{MAINTENANCE_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
        <Field label="Description"><input className="input" value={form.description} onChange={set('description')} /></Field>
        <Field label="Service provider"><input className="input" value={form.serviceProvider} onChange={set('serviceProvider')} /></Field>
        <Field label="Cost"><input className="input" type="number" step="0.01" min="0" value={form.cost} onChange={set('cost')} /></Field>
        <Field label="Status">
          <select className="select" value={form.status} onChange={set('status')}>
            <option value="SCHEDULED">Scheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </Field>
        <Field label="Performed date"><DatePicker value={form.performedDate} onChange={(v) => setForm((f) => ({ ...f, performedDate: v }))} /></Field>
        <Field label="Mileage at service"><input className="input" type="number" min="0" value={form.mileage} onChange={set('mileage')} /></Field>
        <Field label="Next maintenance date"><DatePicker value={form.nextMaintenanceDate} onChange={(v) => setForm((f) => ({ ...f, nextMaintenanceDate: v }))} /></Field>
        <Field label="Next maintenance mileage"><input className="input" type="number" min="0" value={form.nextMaintenanceMileage} onChange={set('nextMaintenanceMileage')} /></Field>
        <div className="sm:col-span-2"><Field label="Notes"><textarea className="input" rows={2} value={form.notes} onChange={set('notes')} /></Field></div>
        {error ? <p className="sm:col-span-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save record'}</button>
        </div>
      </form>
    </Modal>
  );
}

function CompleteModal({ target, onClose }: { target: MaintenanceDto | null; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState({ maintenanceType: '', description: '', serviceProvider: '', cost: '', performedDate: '', mileage: '', nextMaintenanceDate: '', nextMaintenanceMileage: '', notes: '' });
  const [error, setError] = useState('');
  useEffect(() => {
    if (target) {
      setError('');
      setForm({
        maintenanceType: target.maintenanceType, description: target.description || '', serviceProvider: target.serviceProvider || '',
        cost: target.cost?.toString() || '', performedDate: target.performedDate || new Date().toISOString().slice(0, 10),
        mileage: target.mileage?.toString() || '', nextMaintenanceDate: target.nextMaintenanceDate || '',
        nextMaintenanceMileage: target.nextMaintenanceMileage?.toString() || '', notes: target.notes || '',
      });
    }
  }, [target]);

  const mut = useMutation({
    mutationFn: async () => api.post<MaintenanceDto>(`/api/maintenance/${target!.id}/complete`, {
      vehicleId: target!.vehicleId, maintenanceType: form.maintenanceType, description: form.description || null,
      serviceProvider: form.serviceProvider || null, cost: numOrNull(form.cost), performedDate: form.performedDate || null,
      mileage: numOrNull(form.mileage), nextMaintenanceDate: form.nextMaintenanceDate || null,
      nextMaintenanceMileage: numOrNull(form.nextMaintenanceMileage), status: 'COMPLETED', notes: form.notes || null,
    }),
    onSuccess: () => { toast('Maintenance completed (expense recorded).', 'success'); qc.invalidateQueries({ queryKey: ['maintenance'] }); qc.invalidateQueries({ queryKey: ['expenses'] }); qc.invalidateQueries({ queryKey: ['vehicles'] }); onClose(); },
    onError: (e) => setError(errorMessage(e)),
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal open={!!target} title={target ? `Complete: ${target.maintenanceType}` : ''} onClose={onClose} wide>
      {target ? (
        <form className="grid sm:grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); mut.mutate(); }}>
          <Field label="Type"><input className="input" value={form.maintenanceType} onChange={set('maintenanceType')} required /></Field>
          <Field label="Performed date"><DatePicker value={form.performedDate} onChange={(v) => setForm((f) => ({ ...f, performedDate: v }))} /></Field>
          <Field label="Cost"><input className="input" type="number" step="0.01" min="0" value={form.cost} onChange={set('cost')} /></Field>
          <Field label="Mileage"><input className="input" type="number" min="0" value={form.mileage} onChange={set('mileage')} /></Field>
          <Field label="Service provider"><input className="input" value={form.serviceProvider} onChange={set('serviceProvider')} /></Field>
          <Field label="Next maintenance date"><DatePicker value={form.nextMaintenanceDate} onChange={(v) => setForm((f) => ({ ...f, nextMaintenanceDate: v }))} /></Field>
          <Field label="Next mileage"><input className="input" type="number" min="0" value={form.nextMaintenanceMileage} onChange={set('nextMaintenanceMileage')} /></Field>
          <Field label="Description"><input className="input" value={form.description} onChange={set('description')} /></Field>
          {error ? <p className="sm:col-span-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
          <p className="sm:col-span-2 text-xs text-slate-400">Completing records a MAINTENANCE expense and updates the vehicle’s next-maintenance mileages.</p>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button className="btn-primary" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Mark complete'}</button>
          </div>
        </form>
      ) : null}
    </Modal>
  );
}

function ServicesCatalog() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER']);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceDto | null>(null);
  const [form, setForm] = useState({ name: '', description: '', price: '', active: true });
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ServiceDto | null>(null);

  const servicesQ = useQuery<ServiceDto[]>({ queryKey: ['services'], queryFn: () => api.get<ServiceDto[]>('/api/maintenance/services'), placeholderData: keepPreviousData });

  const openCreate = () => { setEditing(null); setForm({ name: '', description: '', price: '', active: true }); setError(''); setFormOpen(true); };
  const openEdit = (s: ServiceDto) => { setEditing(s); setForm({ name: s.name, description: s.description || '', price: String(s.price), active: s.active }); setError(''); setFormOpen(true); };

  const saveMut = useMutation({
    mutationFn: async () => {
      const body = { name: form.name.trim(), description: form.description || null, price: numOrNull(form.price), active: form.active };
      return editing ? api.put<ServiceDto>(`/api/maintenance/services/${editing.id}`, body) : api.post<ServiceDto>('/api/maintenance/services', body);
    },
    onSuccess: () => { toast('Service saved.', 'success'); qc.invalidateQueries({ queryKey: ['services'] }); qc.invalidateQueries({ queryKey: ['services-active'] }); setFormOpen(false); },
    onError: (e) => setError(errorMessage(e)),
  });
  const deleteMut = useMutation({
    mutationFn: (id: number) => api.del(`/api/maintenance/services/${id}`),
    onSuccess: () => { toast('Service deleted.', 'success'); qc.invalidateQueries({ queryKey: ['services'] }); qc.invalidateQueries({ queryKey: ['services-active'] }); setDeleteTarget(null); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">Attachable extras (child seat, GPS, additional driver, …) with prices.</p>
        {canEdit ? <button className="btn-primary btn-sm" onClick={openCreate}>Add service</button> : null}
      </div>
      {servicesQ.isLoading ? <Spinner /> : servicesQ.isError ? <ErrorState message={errorMessage(servicesQ.error)} onRetry={() => servicesQ.refetch()} /> : (servicesQ.data || []).length === 0 ? (
        <EmptyState title="No additional services yet" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700"><th className="th">Name</th><th className="th">Description</th><th className="th text-right">Price</th><th className="th">Active</th><th className="th text-right">Actions</th></tr></thead>
            <tbody>
              {(servicesQ.data || []).map((s) => (
                <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="td font-medium">{s.name}</td><td className="td">{s.description || '—'}</td>
                  <td className="td text-right">{fmtMoney(s.price)}</td><td className="td">{s.active ? 'Yes' : 'No'}</td>
                  <td className="td"><div className="flex gap-1 justify-end">
                    {canEdit ? <button className="btn-secondary btn-sm" onClick={() => openEdit(s)}>Edit</button> : null}
                    {canEdit ? <button className="btn-ghost btn-sm text-red-600 dark:text-red-400" onClick={() => setDeleteTarget(s)}>Delete</button> : null}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={formOpen} title={editing ? 'Edit service' : 'Add service'} onClose={() => setFormOpen(false)}>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (!form.name.trim()) { setError('Name is required.'); return; } if (numOrNull(form.price) === null) { setError('Price is required.'); return; } setError(''); saveMut.mutate(); }}>
          <Field label="Name *"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
          <Field label="Description"><input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Price *"><input className="input" type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></Field>
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active (offered at booking)
          </label>
          {error ? <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button className="btn-primary" disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save service'}</button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={!!deleteTarget} title="Delete service?"
        message={`“${deleteTarget?.name}” will be removed from the catalog. Existing reservations keep their price snapshots.`}
        confirmLabel="Delete" danger busy={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)} />
    </div>
  );
}

export default function MaintenancePage() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER']);
  const [tab, setTab] = useState<'records' | 'scheduled' | 'services'>('records');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceDto | null>(null);
  const [completing, setCompleting] = useState<MaintenanceDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MaintenanceDto | null>(null);

  const maintQ = useQuery<MaintenanceDto[]>({
    queryKey: ['maintenance', tab],
    queryFn: () => api.get<MaintenanceDto[]>(tab === 'scheduled' ? '/api/maintenance/scheduled' : '/api/maintenance'),
    placeholderData: keepPreviousData,
    enabled: tab !== 'services',
  });
  const items = maintQ.data || [];
  const { page, setPage, pageItems } = usePagination(items, 10);

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.del(`/api/maintenance/${id}`),
    onSuccess: () => { toast('Maintenance record deleted.', 'success'); qc.invalidateQueries({ queryKey: ['maintenance'] }); setDeleteTarget(null); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <div>
      <PageHeader title="Maintenance" subtitle="Vehicle servicing, inspections and the additional-services catalog"
        actions={canEdit && tab !== 'services' ? <button className="btn-primary" onClick={() => { setEditing(null); setFormOpen(true); }}>Add record</button> : undefined} />

      <div className="flex gap-1 mb-4">
        {(['records', 'scheduled', 'services'] as const).map((t) => (
          <button key={t} className={tab === t ? 'btn-primary btn-sm capitalize' : 'btn-secondary btn-sm capitalize'} onClick={() => setTab(t)}>
            {t === 'services' ? 'Services catalog' : t}
          </button>
        ))}
      </div>

      {tab === 'services' ? <ServicesCatalog /> : (
        <>
          {maintQ.isLoading ? <Spinner /> : maintQ.isError ? <ErrorState message={errorMessage(maintQ.error)} onRetry={() => maintQ.refetch()} /> : items.length === 0 ? (
            <div className="card"><EmptyState title={tab === 'scheduled' ? 'Nothing scheduled' : 'No maintenance records yet'} /></div>
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[820px]">
                <thead><tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="th">Vehicle</th><th className="th">Type</th><th className="th">Performed</th><th className="th">Status</th>
                  <th className="th text-right">Cost</th><th className="th">Next due</th><th className="th text-right">Actions</th>
                </tr></thead>
                <tbody>
                  {pageItems.map((m) => (
                    <tr key={m.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="td">{m.vehicleLabel}</td>
                      <td className="td">{m.maintenanceType}{m.description ? <span className="block text-xs text-slate-400">{m.description}</span> : null}</td>
                      <td className="td">{fmtDate(m.performedDate)}</td>
                      <td className="td"><StatusBadge status={m.status} /></td>
                      <td className="td text-right">{fmtMoney(m.cost)}</td>
                      <td className="td">{fmtDate(m.nextMaintenanceDate)}{m.nextMaintenanceMileage ? ` · ${m.nextMaintenanceMileage} km` : ''}</td>
                      <td className="td">
                        <div className="flex gap-1 justify-end">
                          {canEdit && m.status !== 'COMPLETED' ? <button className="btn-primary btn-sm" onClick={() => setCompleting(m)}>Complete</button> : null}
                          {canEdit ? <button className="btn-secondary btn-sm" onClick={() => { setEditing(m); setFormOpen(true); }}>Edit</button> : null}
                          {canEdit ? <button className="btn-ghost btn-sm text-red-600 dark:text-red-400" onClick={() => setDeleteTarget(m)}>Delete</button> : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} pageSize={10} total={items.length} onPage={setPage} />
        </>
      )}

      <MaintModal open={formOpen} initial={editing} onClose={() => setFormOpen(false)} />
      <CompleteModal target={completing} onClose={() => setCompleting(null)} />
      <ConfirmDialog open={!!deleteTarget} title="Delete maintenance record?"
        message={`${deleteTarget?.maintenanceType} for ${deleteTarget?.vehicleLabel} will be permanently deleted.`}
        confirmLabel="Delete" danger busy={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)} />
    </div>
  );
}
