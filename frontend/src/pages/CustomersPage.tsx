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
import type { CustomerDto, DocumentDto } from '../types/api';
import { daysFromNow, fmtDate, fmtDateTime, fmtMoney, humanize, todayISO } from '../utils/format';

interface CustomerForm {
  firstName: string; lastName: string; phone: string; email: string; personalId: string; dateOfBirth: string;
  address: string; drivingLicenseNumber: string; drivingLicenseIssueDate: string; drivingLicenseExpirationDate: string; notes: string;
}
const EMPTY: CustomerForm = {
  firstName: '', lastName: '', phone: '', email: '', personalId: '', dateOfBirth: '', address: '',
  drivingLicenseNumber: '', drivingLicenseIssueDate: '', drivingLicenseExpirationDate: '', notes: '',
};
function toForm(c: CustomerDto): CustomerForm {
  return {
    firstName: c.firstName, lastName: c.lastName, phone: c.phone || '', email: c.email || '', personalId: c.personalId || '',
    dateOfBirth: c.dateOfBirth || '', address: c.address || '', drivingLicenseNumber: c.drivingLicenseNumber || '',
    drivingLicenseIssueDate: c.drivingLicenseIssueDate || '', drivingLicenseExpirationDate: c.drivingLicenseExpirationDate || '',
    notes: c.notes || '',
  };
}

function CustomerFormModal({ open, initial, onClose }: { open: boolean; initial: CustomerDto | null; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState<CustomerForm>(EMPTY);
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setForm(initial ? toForm(initial) : EMPTY); setError(''); } }, [open, initial]);
  const set = (k: keyof CustomerForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone || null,
        email: form.email || null, personalId: form.personalId || null, dateOfBirth: form.dateOfBirth || null,
        address: form.address || null, drivingLicenseNumber: form.drivingLicenseNumber || null,
        drivingLicenseIssueDate: form.drivingLicenseIssueDate || null,
        drivingLicenseExpirationDate: form.drivingLicenseExpirationDate || null, notes: form.notes || null,
      };
      return initial ? api.put<CustomerDto>(`/api/customers/${initial.id}`, body) : api.post<CustomerDto>('/api/customers', body);
    },
    onSuccess: () => { toast(initial ? 'Customer updated.' : 'Customer added.', 'success'); qc.invalidateQueries({ queryKey: ['customers'] }); onClose(); },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal open={open} title={initial ? `Edit ${initial.firstName} ${initial.lastName}` : 'Add customer'} onClose={onClose} wide>
      <form onSubmit={(e) => { e.preventDefault(); if (!form.firstName.trim() || !form.lastName.trim()) { setError('First and last name are required.'); return; } save.mutate(); }} className="grid sm:grid-cols-2 gap-3">
        <Field label="First name *"><input className="input" value={form.firstName} onChange={set('firstName')} required /></Field>
        <Field label="Last name *"><input className="input" value={form.lastName} onChange={set('lastName')} required /></Field>
        <Field label="Phone"><input className="input" value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Email"><input className="input" type="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Personal ID / passport"><input className="input" value={form.personalId} onChange={set('personalId')} /></Field>
        <Field label="Date of birth"><DatePicker value={form.dateOfBirth} max={todayISO()} onChange={(v) => setForm((f) => ({ ...f, dateOfBirth: v }))} /></Field>
        <Field label="Address"><input className="input" value={form.address} onChange={set('address')} /></Field>
        <Field label="Driving license number" hint="Required before a rental can be started."><input className="input" value={form.drivingLicenseNumber} onChange={set('drivingLicenseNumber')} /></Field>
        <Field label="License issue date"><DatePicker value={form.drivingLicenseIssueDate} onChange={(v) => setForm((f) => ({ ...f, drivingLicenseIssueDate: v }))} /></Field>
        <Field label="License expiration"><DatePicker value={form.drivingLicenseExpirationDate} onChange={(v) => setForm((f) => ({ ...f, drivingLicenseExpirationDate: v }))} /></Field>
        <div className="sm:col-span-2"><Field label="Notes"><textarea className="input" rows={2} value={form.notes} onChange={set('notes')} /></Field></div>
        {error ? <p className="sm:col-span-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save customer'}</button>
        </div>
      </form>
    </Modal>
  );
}

type HistoryMap = {
  customer: CustomerDto;
  reservations: { id: number; code: string; status: string; pickupAt: string; totalAmount: number }[];
  rentals: { id: number; code: string; status: string; startAt: string; totalAmount: number; outstandingBalance: number }[];
  payments: { id: number; amount: number; method: string; type: string; paidAt: string }[];
  damages: { rentalId: number; description: string; cost: number }[];
  totalSpent: number; outstandingBalance: number;
};

function CustomerDetail({ customer, onClose, onEdit }: { customer: CustomerDto; onClose: () => void; onEdit: (c: CustomerDto) => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'profile' | 'history' | 'documents'>('profile');
  const historyQ = useQuery<HistoryMap>({ queryKey: ['customer-history', customer.id], queryFn: () => api.get<HistoryMap>(`/api/customers/${customer.id}/history`), enabled: tab === 'history' });
  const docsQ = useQuery<DocumentDto[]>({ queryKey: ['customer-docs', customer.id], queryFn: () => api.get<DocumentDto[]>(`/api/customers/${customer.id}/documents`), enabled: tab === 'documents' });
  const [docType, setDocType] = useState('IDENTITY');
  const [docExp, setDocExp] = useState('');
  const [uploading, setUploading] = useState(false);

  return (
    <Modal open title={`${customer.firstName} ${customer.lastName}`} onClose={onClose} wide>
      <div className="flex flex-wrap gap-1 mb-4">
        {(['profile', 'history', 'documents'] as const).map((t) => (
          <button key={t} className={tab === t ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setTab(t)}>{humanize(t)}</button>
        ))}
        <button className="btn-ghost btn-sm ml-auto" onClick={() => onEdit(customer)}>Edit customer</button>
      </div>

      {tab === 'profile' ? (
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <p><span className="text-slate-400">Phone:</span> {customer.phone || '—'}</p>
          <p><span className="text-slate-400">Email:</span> {customer.email || '—'}</p>
          <p><span className="text-slate-400">Personal ID:</span> {customer.personalId || '—'}</p>
          <p><span className="text-slate-400">Date of birth:</span> {fmtDate(customer.dateOfBirth)}</p>
          <p><span className="text-slate-400">Address:</span> {customer.address || '—'}</p>
          <p><span className="text-slate-400">License:</span> {customer.drivingLicenseNumber || '—'}</p>
          <p><span className="text-slate-400">License issued:</span> {fmtDate(customer.drivingLicenseIssueDate)}</p>
          <p><span className="text-slate-400">License expires:</span> {fmtDate(customer.drivingLicenseExpirationDate)}</p>
          <p><span className="text-slate-400">Registered:</span> {fmtDateTime(customer.registrationDate)}{customer.archived ? ' · archived' : ''}</p>
          {customer.notes ? <p className="sm:col-span-2"><span className="text-slate-400">Notes:</span> {customer.notes}</p> : null}
        </div>
      ) : null}

      {tab === 'history' ? (
        historyQ.isLoading ? <Spinner /> : historyQ.isError ? <ErrorState message={errorMessage(historyQ.error)} onRetry={() => historyQ.refetch()} /> : historyQ.data ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-4">
              <p><span className="text-slate-400">Total spent:</span> <strong>{fmtMoney(historyQ.data.totalSpent)}</strong></p>
              <p><span className="text-slate-400">Outstanding:</span> <strong>{fmtMoney(historyQ.data.outstandingBalance)}</strong></p>
            </div>
            <div>
              <p className="label">Reservations</p>
              {historyQ.data.reservations.length === 0 ? <p className="text-slate-400">None</p> : (
                <ul className="space-y-1">{historyQ.data.reservations.map((r) => (
                  <li key={r.id} className="flex justify-between gap-2"><span>{r.code} · <StatusBadge status={r.status} /></span><span className="text-slate-500">{fmtDateTime(r.pickupAt)} · {fmtMoney(r.totalAmount)}</span></li>
                ))}</ul>
              )}
            </div>
            <div>
              <p className="label">Rentals</p>
              {historyQ.data.rentals.length === 0 ? <p className="text-slate-400">None</p> : (
                <ul className="space-y-1">{historyQ.data.rentals.map((r) => (
                  <li key={r.id} className="flex justify-between gap-2"><span>{r.code} · <StatusBadge status={r.status} /></span><span className="text-slate-500">{fmtDateTime(r.startAt)} · {fmtMoney(r.totalAmount)} · outstanding {fmtMoney(r.outstandingBalance)}</span></li>
                ))}</ul>
              )}
            </div>
            <div>
              <p className="label">Payments</p>
              {historyQ.data.payments.length === 0 ? <p className="text-slate-400">None</p> : (
                <ul className="space-y-1">{historyQ.data.payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2"><span>{humanize(p.type)} · {humanize(p.method)}</span><span className="text-slate-500">{fmtDateTime(p.paidAt)} · {fmtMoney(p.amount)}</span></li>
                ))}</ul>
              )}
            </div>
            <div>
              <p className="label">Damages</p>
              {historyQ.data.damages.length === 0 ? <p className="text-slate-400">None recorded</p> : (
                <ul className="space-y-1">{historyQ.data.damages.map((d, i) => (
                  <li key={i} className="flex justify-between gap-2"><span>{d.description} (rental #{d.rentalId})</span><span>{fmtMoney(d.cost)}</span></li>
                ))}</ul>
              )}
            </div>
          </div>
        ) : null
      ) : null}

      {tab === 'documents' ? (
        <div>
          {docsQ.isLoading ? <Spinner /> : (docsQ.data || []).length === 0 ? <EmptyState title="No documents yet" hint="Identity and license scans can be restricted by role on the server." /> : (
            <table className="w-full"><thead><tr><th className="th">Type</th><th className="th">File</th><th className="th">Expires</th><th className="th" /></tr></thead>
              <tbody>{(docsQ.data || []).map((doc) => (
                <tr key={doc.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="td">{humanize(doc.documentType)}</td><td className="td">{doc.fileName}</td><td className="td">{fmtDate(doc.expirationDate)}</td>
                  <td className="td text-right"><button className="btn-secondary btn-sm" onClick={() => download(`/api/documents/customer/${doc.id}`, doc.fileName).catch((e) => toast(errorMessage(e), 'error'))}>Preview / download</button></td>
                </tr>))}</tbody></table>
          )}
          <div className="flex flex-wrap items-end gap-2 mt-3">
            <Field label="Document type">
              <select className="select" value={docType} onChange={(e) => setDocType(e.target.value)}>
                <option value="IDENTITY">Identity document</option>
                <option value="DRIVING_LICENSE">Driving license</option>
                <option value="OTHER">Other</option>
              </select>
            </Field>
            <Field label="Expiration (optional)"><DatePicker value={docExp} onChange={setDocExp} /></Field>
            <label className="btn-secondary cursor-pointer">
              {uploading ? 'Uploading…' : 'Upload document'}
              <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={uploading}
                onChange={async (e) => {
                  const f = e.target.files?.[0]; e.target.value = '';
                  if (!f) return;
                  setUploading(true);
                  try {
                    const fd = new FormData(); fd.append('file', f); fd.append('type', docType); if (docExp) fd.append('expirationDate', docExp);
                    await upload(`/api/customers/${customer.id}/documents`, fd);
                    toast('Document uploaded.', 'success');
                    qc.invalidateQueries({ queryKey: ['customer-docs', customer.id] });
                  } catch (err) { toast(errorMessage(err), 'error'); }
                  finally { setUploading(false); }
                }} />
            </label>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default function CustomersPage() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE']);
  const canArchive = hasRole(user, ['ADMINISTRATOR', 'MANAGER']);
  const [search, setSearch] = useState(params.get('search') || '');
  const [showArchived, setShowArchived] = useState(false);
  const [sort, setSort] = useState<SortState>({ key: 'name', dir: 1 });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerDto | null>(null);
  const [detail, setDetail] = useState<CustomerDto | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CustomerDto | null>(null);

  useEffect(() => { setSearch(params.get('search') || ''); }, [params]);

  const customersQ = useQuery<CustomerDto[]>({
    queryKey: ['customers', showArchived],
    queryFn: () => api.get<CustomerDto[]>(`/api/customers${showArchived ? '?includeArchived=true' : ''}`),
    placeholderData: keepPreviousData,
  });

  const filtered = (customersQ.data || []).filter((c) =>
    (!search || `${c.firstName} ${c.lastName} ${c.email || ''} ${c.phone || ''}`.toLowerCase().includes(search.toLowerCase())) &&
    (showArchived || !c.archived));
  const sorted = sortItems(filtered, sort, (c, k) => {
    switch (k) {
      case 'name': return `${c.lastName} ${c.firstName}`;
      case 'licenseExp': return c.drivingLicenseExpirationDate;
      case 'registered': return c.registrationDate;
      default: return c.lastName;
    }
  });
  const { page, setPage, pageItems } = usePagination(sorted, 10);
  const onSort = (k: string) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 1 ? -1 : 1 } : { key: k, dir: 1 }));

  const archiveMut = useMutation({
    mutationFn: (c: CustomerDto) => api.post(`/api/customers/${c.id}/${c.archived ? 'restore' : 'archive'}`),
    onSuccess: (_d, c) => { toast(c.archived ? 'Customer restored.' : 'Customer archived.', 'success'); qc.invalidateQueries({ queryKey: ['customers'] }); setArchiveTarget(null); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <div>
      <PageHeader title="Customers" subtitle="Profiles, licenses, history and balances"
        actions={canEdit ? <button className="btn-primary" onClick={() => { setEditing(null); setFormOpen(true); }}>Add customer</button> : undefined} />

      <div className="card p-3 mb-4 flex flex-wrap gap-2 items-end">
        <div className="flex-1 min-w-[180px]">
          <label className="label">Search</label>
          <input className="input" placeholder="Name, email, phone…" value={search}
            onChange={(e) => { setSearch(e.target.value); setParams((p) => { const n = new URLSearchParams(p); if (e.target.value) n.set('search', e.target.value); else n.delete('search'); return n; }, { replace: true }); }} />
        </div>
        <label className="flex items-center gap-2 text-sm pb-2 text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived
        </label>
      </div>

      {customersQ.isLoading ? <Spinner /> : customersQ.isError ? <ErrorState message={errorMessage(customersQ.error)} onRetry={() => customersQ.refetch()} /> : sorted.length === 0 ? (
        <div className="card"><EmptyState title="No customers match" hint="Add a customer to get started." /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <SortTh label="Name" sortKey="name" current={sort.key} direction={sort.dir} onSort={onSort} />
              <th className="th">Contact</th><th className="th">License</th>
              <SortTh label="License expires" sortKey="licenseExp" current={sort.key} direction={sort.dir} onSort={onSort} />
              <SortTh label="Registered" sortKey="registered" current={sort.key} direction={sort.dir} onSort={onSort} />
              <th className="th text-right">Actions</th>
            </tr></thead>
            <tbody>
              {pageItems.map((c) => {
                const expDays = daysFromNow(c.drivingLicenseExpirationDate);
                const licWarn = !c.drivingLicenseNumber ? 'No license on file' : expDays !== null && expDays < 0 ? 'License expired' : expDays !== null && expDays <= 30 ? 'License expires soon' : '';
                return (
                  <tr key={c.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="td font-medium">{c.firstName} {c.lastName}{c.archived ? <span className="text-xs text-slate-400 ml-1">archived</span> : null}</td>
                    <td className="td">{c.phone || '—'}<br /><span className="text-xs text-slate-400">{c.email || ''}</span></td>
                    <td className="td">{c.drivingLicenseNumber || <span className="text-red-600 dark:text-red-400 text-xs font-medium">missing</span>}</td>
                    <td className="td">{fmtDate(c.drivingLicenseExpirationDate)}{licWarn ? <span className="block text-xs text-amber-700 dark:text-amber-300 font-medium">{licWarn}</span> : null}</td>
                    <td className="td">{fmtDate(c.registrationDate)}</td>
                    <td className="td">
                      <div className="flex gap-1 justify-end">
                        <button className="btn-secondary btn-sm" onClick={() => setDetail(c)}>View</button>
                        {canEdit ? <button className="btn-secondary btn-sm" onClick={() => { setEditing(c); setFormOpen(true); }}>Edit</button> : null}
                        {canArchive ? <button className="btn-ghost btn-sm" onClick={() => setArchiveTarget(c)}>{c.archived ? 'Restore' : 'Archive'}</button> : null}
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

      <CustomerFormModal open={formOpen} initial={editing} onClose={() => setFormOpen(false)} />
      {detail ? <CustomerDetail customer={detail} onClose={() => setDetail(null)} onEdit={(c) => { setDetail(null); setEditing(c); setFormOpen(true); }} /> : null}
      <ConfirmDialog open={!!archiveTarget} title={archiveTarget?.archived ? 'Restore customer?' : 'Archive customer?'}
        message={`${archiveTarget?.firstName} ${archiveTarget?.lastName} ${archiveTarget?.archived ? 'will be active again.' : 'will be archived. History is preserved.'}`}
        confirmLabel={archiveTarget?.archived ? 'Restore' : 'Archive'} danger={!archiveTarget?.archived} busy={archiveMut.isPending}
        onCancel={() => setArchiveTarget(null)} onConfirm={() => archiveTarget && archiveMut.mutate(archiveTarget)} />
    </div>
  );
}
