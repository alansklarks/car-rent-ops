var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, download, upload } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, SortTh, Spinner, StatusBadge, errorMessage, sortItems, usePagination, } from '../components/ui';
import { daysFromNow, fmtDate, fmtDateTime, fmtMoney, humanize } from '../utils/format';
const EMPTY = {
    firstName: '', lastName: '', phone: '', email: '', personalId: '', dateOfBirth: '', address: '',
    drivingLicenseNumber: '', drivingLicenseIssueDate: '', drivingLicenseExpirationDate: '', notes: '',
};
function toForm(c) {
    return {
        firstName: c.firstName, lastName: c.lastName, phone: c.phone || '', email: c.email || '', personalId: c.personalId || '',
        dateOfBirth: c.dateOfBirth || '', address: c.address || '', drivingLicenseNumber: c.drivingLicenseNumber || '',
        drivingLicenseIssueDate: c.drivingLicenseIssueDate || '', drivingLicenseExpirationDate: c.drivingLicenseExpirationDate || '',
        notes: c.notes || '',
    };
}
function CustomerFormModal({ open, initial, onClose }) {
    const toast = useToast();
    const qc = useQueryClient();
    const [form, setForm] = useState(EMPTY);
    const [error, setError] = useState('');
    useEffect(() => { if (open) {
        setForm(initial ? toForm(initial) : EMPTY);
        setError('');
    } }, [open, initial]);
    const set = (k) => (e) => setForm((f) => (Object.assign(Object.assign({}, f), { [k]: e.target.value })));
    const save = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
            const body = {
                firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone || null,
                email: form.email || null, personalId: form.personalId || null, dateOfBirth: form.dateOfBirth || null,
                address: form.address || null, drivingLicenseNumber: form.drivingLicenseNumber || null,
                drivingLicenseIssueDate: form.drivingLicenseIssueDate || null,
                drivingLicenseExpirationDate: form.drivingLicenseExpirationDate || null, notes: form.notes || null,
            };
            return initial ? api.put(`/api/customers/${initial.id}`, body) : api.post('/api/customers', body);
        }),
        onSuccess: () => { toast(initial ? 'Customer updated.' : 'Customer added.', 'success'); qc.invalidateQueries({ queryKey: ['customers'] }); onClose(); },
        onError: (e) => setError(errorMessage(e)),
    });
    return (_jsx(Modal, { open: open, title: initial ? `Edit ${initial.firstName} ${initial.lastName}` : 'Add customer', onClose: onClose, wide: true, children: _jsxs("form", { onSubmit: (e) => { e.preventDefault(); if (!form.firstName.trim() || !form.lastName.trim()) {
                setError('First and last name are required.');
                return;
            } save.mutate(); }, className: "grid sm:grid-cols-2 gap-3", children: [_jsx(Field, { label: "First name *", children: _jsx("input", { className: "input", value: form.firstName, onChange: set('firstName'), required: true }) }), _jsx(Field, { label: "Last name *", children: _jsx("input", { className: "input", value: form.lastName, onChange: set('lastName'), required: true }) }), _jsx(Field, { label: "Phone", children: _jsx("input", { className: "input", value: form.phone, onChange: set('phone') }) }), _jsx(Field, { label: "Email", children: _jsx("input", { className: "input", type: "email", value: form.email, onChange: set('email') }) }), _jsx(Field, { label: "Personal ID / passport", children: _jsx("input", { className: "input", value: form.personalId, onChange: set('personalId') }) }), _jsx(Field, { label: "Date of birth", children: _jsx("input", { className: "input", type: "date", value: form.dateOfBirth, onChange: set('dateOfBirth') }) }), _jsx(Field, { label: "Address", children: _jsx("input", { className: "input", value: form.address, onChange: set('address') }) }), _jsx(Field, { label: "Driving license number", hint: "Required before a rental can be started.", children: _jsx("input", { className: "input", value: form.drivingLicenseNumber, onChange: set('drivingLicenseNumber') }) }), _jsx(Field, { label: "License issue date", children: _jsx("input", { className: "input", type: "date", value: form.drivingLicenseIssueDate, onChange: set('drivingLicenseIssueDate') }) }), _jsx(Field, { label: "License expiration", children: _jsx("input", { className: "input", type: "date", value: form.drivingLicenseExpirationDate, onChange: set('drivingLicenseExpirationDate') }) }), _jsx("div", { className: "sm:col-span-2", children: _jsx(Field, { label: "Notes", children: _jsx("textarea", { className: "input", rows: 2, value: form.notes, onChange: set('notes') }) }) }), error ? _jsx("p", { className: "sm:col-span-2 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "sm:col-span-2 flex justify-end gap-2", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: onClose, children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: save.isPending, children: save.isPending ? 'Saving…' : 'Save customer' })] })] }) }));
}
function CustomerDetail({ customer, onClose, onEdit }) {
    const toast = useToast();
    const qc = useQueryClient();
    const [tab, setTab] = useState('profile');
    const historyQ = useQuery({ queryKey: ['customer-history', customer.id], queryFn: () => api.get(`/api/customers/${customer.id}/history`), enabled: tab === 'history' });
    const docsQ = useQuery({ queryKey: ['customer-docs', customer.id], queryFn: () => api.get(`/api/customers/${customer.id}/documents`), enabled: tab === 'documents' });
    const [docType, setDocType] = useState('IDENTITY');
    const [docExp, setDocExp] = useState('');
    const [uploading, setUploading] = useState(false);
    return (_jsxs(Modal, { open: true, title: `${customer.firstName} ${customer.lastName}`, onClose: onClose, wide: true, children: [_jsxs("div", { className: "flex flex-wrap gap-1 mb-4", children: [['profile', 'history', 'documents'].map((t) => (_jsx("button", { className: tab === t ? 'btn-primary btn-sm' : 'btn-secondary btn-sm', onClick: () => setTab(t), children: humanize(t) }, t))), _jsx("button", { className: "btn-ghost btn-sm ml-auto", onClick: () => onEdit(customer), children: "Edit customer" })] }), tab === 'profile' ? (_jsxs("div", { className: "grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm", children: [_jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Phone:" }), " ", customer.phone || '—'] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Email:" }), " ", customer.email || '—'] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Personal ID:" }), " ", customer.personalId || '—'] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Date of birth:" }), " ", fmtDate(customer.dateOfBirth)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Address:" }), " ", customer.address || '—'] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "License:" }), " ", customer.drivingLicenseNumber || '—'] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "License issued:" }), " ", fmtDate(customer.drivingLicenseIssueDate)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "License expires:" }), " ", fmtDate(customer.drivingLicenseExpirationDate)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Registered:" }), " ", fmtDateTime(customer.registrationDate), customer.archived ? ' · archived' : ''] }), customer.notes ? _jsxs("p", { className: "sm:col-span-2", children: [_jsx("span", { className: "text-slate-400", children: "Notes:" }), " ", customer.notes] }) : null] })) : null, tab === 'history' ? (historyQ.isLoading ? _jsx(Spinner, {}) : historyQ.isError ? _jsx(ErrorState, { message: errorMessage(historyQ.error), onRetry: () => historyQ.refetch() }) : historyQ.data ? (_jsxs("div", { className: "space-y-4 text-sm", children: [_jsxs("div", { className: "flex flex-wrap gap-4", children: [_jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Total spent:" }), " ", _jsx("strong", { children: fmtMoney(historyQ.data.totalSpent) })] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Outstanding:" }), " ", _jsx("strong", { children: fmtMoney(historyQ.data.outstandingBalance) })] })] }), _jsxs("div", { children: [_jsx("p", { className: "label", children: "Reservations" }), historyQ.data.reservations.length === 0 ? _jsx("p", { className: "text-slate-400", children: "None" }) : (_jsx("ul", { className: "space-y-1", children: historyQ.data.reservations.map((r) => (_jsxs("li", { className: "flex justify-between gap-2", children: [_jsxs("span", { children: [r.code, " \u00B7 ", _jsx(StatusBadge, { status: r.status })] }), _jsxs("span", { className: "text-slate-500", children: [fmtDateTime(r.pickupAt), " \u00B7 ", fmtMoney(r.totalAmount)] })] }, r.id))) }))] }), _jsxs("div", { children: [_jsx("p", { className: "label", children: "Rentals" }), historyQ.data.rentals.length === 0 ? _jsx("p", { className: "text-slate-400", children: "None" }) : (_jsx("ul", { className: "space-y-1", children: historyQ.data.rentals.map((r) => (_jsxs("li", { className: "flex justify-between gap-2", children: [_jsxs("span", { children: [r.code, " \u00B7 ", _jsx(StatusBadge, { status: r.status })] }), _jsxs("span", { className: "text-slate-500", children: [fmtDateTime(r.startAt), " \u00B7 ", fmtMoney(r.totalAmount), " \u00B7 outstanding ", fmtMoney(r.outstandingBalance)] })] }, r.id))) }))] }), _jsxs("div", { children: [_jsx("p", { className: "label", children: "Payments" }), historyQ.data.payments.length === 0 ? _jsx("p", { className: "text-slate-400", children: "None" }) : (_jsx("ul", { className: "space-y-1", children: historyQ.data.payments.map((p) => (_jsxs("li", { className: "flex justify-between gap-2", children: [_jsxs("span", { children: [humanize(p.type), " \u00B7 ", humanize(p.method)] }), _jsxs("span", { className: "text-slate-500", children: [fmtDateTime(p.paidAt), " \u00B7 ", fmtMoney(p.amount)] })] }, p.id))) }))] }), _jsxs("div", { children: [_jsx("p", { className: "label", children: "Damages" }), historyQ.data.damages.length === 0 ? _jsx("p", { className: "text-slate-400", children: "None recorded" }) : (_jsx("ul", { className: "space-y-1", children: historyQ.data.damages.map((d, i) => (_jsxs("li", { className: "flex justify-between gap-2", children: [_jsxs("span", { children: [d.description, " (rental #", d.rentalId, ")"] }), _jsx("span", { children: fmtMoney(d.cost) })] }, i))) }))] })] })) : null) : null, tab === 'documents' ? (_jsxs("div", { children: [docsQ.isLoading ? _jsx(Spinner, {}) : (docsQ.data || []).length === 0 ? _jsx(EmptyState, { title: "No documents yet", hint: "Identity and license scans can be restricted by role on the server." }) : (_jsxs("table", { className: "w-full", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "th", children: "Type" }), _jsx("th", { className: "th", children: "File" }), _jsx("th", { className: "th", children: "Expires" }), _jsx("th", { className: "th" })] }) }), _jsx("tbody", { children: (docsQ.data || []).map((doc) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800", children: [_jsx("td", { className: "td", children: humanize(doc.documentType) }), _jsx("td", { className: "td", children: doc.fileName }), _jsx("td", { className: "td", children: fmtDate(doc.expirationDate) }), _jsx("td", { className: "td text-right", children: _jsx("button", { className: "btn-secondary btn-sm", onClick: () => download(`/api/documents/customer/${doc.id}`, doc.fileName).catch((e) => toast(errorMessage(e), 'error')), children: "Preview / download" }) })] }, doc.id))) })] })), _jsxs("div", { className: "flex flex-wrap items-end gap-2 mt-3", children: [_jsx(Field, { label: "Document type", children: _jsxs("select", { className: "select", value: docType, onChange: (e) => setDocType(e.target.value), children: [_jsx("option", { value: "IDENTITY", children: "Identity document" }), _jsx("option", { value: "DRIVING_LICENSE", children: "Driving license" }), _jsx("option", { value: "OTHER", children: "Other" })] }) }), _jsx(Field, { label: "Expiration (optional)", children: _jsx("input", { className: "input", type: "date", value: docExp, onChange: (e) => setDocExp(e.target.value) }) }), _jsxs("label", { className: "btn-secondary cursor-pointer", children: [uploading ? 'Uploading…' : 'Upload document', _jsx("input", { type: "file", className: "hidden", accept: ".pdf,.jpg,.jpeg,.png,.webp", disabled: uploading, onChange: (e) => __awaiter(this, void 0, void 0, function* () {
                                            var _a;
                                            const f = (_a = e.target.files) === null || _a === void 0 ? void 0 : _a[0];
                                            e.target.value = '';
                                            if (!f)
                                                return;
                                            setUploading(true);
                                            try {
                                                const fd = new FormData();
                                                fd.append('file', f);
                                                fd.append('type', docType);
                                                if (docExp)
                                                    fd.append('expirationDate', docExp);
                                                yield upload(`/api/customers/${customer.id}/documents`, fd);
                                                toast('Document uploaded.', 'success');
                                                qc.invalidateQueries({ queryKey: ['customer-docs', customer.id] });
                                            }
                                            catch (err) {
                                                toast(errorMessage(err), 'error');
                                            }
                                            finally {
                                                setUploading(false);
                                            }
                                        }) })] })] })] })) : null] }));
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
    const [sort, setSort] = useState({ key: 'name', dir: 1 });
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [detail, setDetail] = useState(null);
    const [archiveTarget, setArchiveTarget] = useState(null);
    useEffect(() => { setSearch(params.get('search') || ''); }, [params]);
    const customersQ = useQuery({
        queryKey: ['customers', showArchived],
        queryFn: () => api.get(`/api/customers${showArchived ? '?includeArchived=true' : ''}`),
        placeholderData: keepPreviousData,
    });
    const filtered = (customersQ.data || []).filter((c) => (!search || `${c.firstName} ${c.lastName} ${c.email || ''} ${c.phone || ''}`.toLowerCase().includes(search.toLowerCase())) &&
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
    const onSort = (k) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 1 ? -1 : 1 } : { key: k, dir: 1 }));
    const archiveMut = useMutation({
        mutationFn: (c) => api.post(`/api/customers/${c.id}/${c.archived ? 'restore' : 'archive'}`),
        onSuccess: (_d, c) => { toast(c.archived ? 'Customer restored.' : 'Customer archived.', 'success'); qc.invalidateQueries({ queryKey: ['customers'] }); setArchiveTarget(null); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Customers", subtitle: "Profiles, licenses, history and balances", actions: canEdit ? _jsx("button", { className: "btn-primary", onClick: () => { setEditing(null); setFormOpen(true); }, children: "Add customer" }) : undefined }), _jsxs("div", { className: "card p-3 mb-4 flex flex-wrap gap-2 items-end", children: [_jsxs("div", { className: "flex-1 min-w-[180px]", children: [_jsx("label", { className: "label", children: "Search" }), _jsx("input", { className: "input", placeholder: "Name, email, phone\u2026", value: search, onChange: (e) => { setSearch(e.target.value); setParams((p) => { const n = new URLSearchParams(p); if (e.target.value)
                                    n.set('search', e.target.value);
                                else
                                    n.delete('search'); return n; }, { replace: true }); } })] }), _jsxs("label", { className: "flex items-center gap-2 text-sm pb-2 text-slate-600 dark:text-slate-300", children: [_jsx("input", { type: "checkbox", checked: showArchived, onChange: (e) => setShowArchived(e.target.checked) }), " Show archived"] })] }), customersQ.isLoading ? _jsx(Spinner, {}) : customersQ.isError ? _jsx(ErrorState, { message: errorMessage(customersQ.error), onRetry: () => customersQ.refetch() }) : sorted.length === 0 ? (_jsx("div", { className: "card", children: _jsx(EmptyState, { title: "No customers match", hint: "Add a customer to get started." }) })) : (_jsx("div", { className: "card overflow-x-auto", children: _jsxs("table", { className: "w-full min-w-[720px]", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-slate-200 dark:border-slate-700", children: [_jsx(SortTh, { label: "Name", sortKey: "name", current: sort.key, direction: sort.dir, onSort: onSort }), _jsx("th", { className: "th", children: "Contact" }), _jsx("th", { className: "th", children: "License" }), _jsx(SortTh, { label: "License expires", sortKey: "licenseExp", current: sort.key, direction: sort.dir, onSort: onSort }), _jsx(SortTh, { label: "Registered", sortKey: "registered", current: sort.key, direction: sort.dir, onSort: onSort }), _jsx("th", { className: "th text-right", children: "Actions" })] }) }), _jsx("tbody", { children: pageItems.map((c) => {
                                const expDays = daysFromNow(c.drivingLicenseExpirationDate);
                                const licWarn = !c.drivingLicenseNumber ? 'No license on file' : expDays !== null && expDays < 0 ? 'License expired' : expDays !== null && expDays <= 30 ? 'License expires soon' : '';
                                return (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50", children: [_jsxs("td", { className: "td font-medium", children: [c.firstName, " ", c.lastName, c.archived ? _jsx("span", { className: "text-xs text-slate-400 ml-1", children: "archived" }) : null] }), _jsxs("td", { className: "td", children: [c.phone || '—', _jsx("br", {}), _jsx("span", { className: "text-xs text-slate-400", children: c.email || '' })] }), _jsx("td", { className: "td", children: c.drivingLicenseNumber || _jsx("span", { className: "text-red-600 dark:text-red-400 text-xs font-medium", children: "missing" }) }), _jsxs("td", { className: "td", children: [fmtDate(c.drivingLicenseExpirationDate), licWarn ? _jsx("span", { className: "block text-xs text-amber-700 dark:text-amber-300 font-medium", children: licWarn }) : null] }), _jsx("td", { className: "td", children: fmtDate(c.registrationDate) }), _jsx("td", { className: "td", children: _jsxs("div", { className: "flex gap-1 justify-end", children: [_jsx("button", { className: "btn-secondary btn-sm", onClick: () => setDetail(c), children: "View" }), canEdit ? _jsx("button", { className: "btn-secondary btn-sm", onClick: () => { setEditing(c); setFormOpen(true); }, children: "Edit" }) : null, canArchive ? _jsx("button", { className: "btn-ghost btn-sm", onClick: () => setArchiveTarget(c), children: c.archived ? 'Restore' : 'Archive' }) : null] }) })] }, c.id));
                            }) })] }) })), _jsx(Pagination, { page: page, pageSize: 10, total: sorted.length, onPage: setPage }), _jsx(CustomerFormModal, { open: formOpen, initial: editing, onClose: () => setFormOpen(false) }), detail ? _jsx(CustomerDetail, { customer: detail, onClose: () => setDetail(null), onEdit: (c) => { setDetail(null); setEditing(c); setFormOpen(true); } }) : null, _jsx(ConfirmDialog, { open: !!archiveTarget, title: (archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.archived) ? 'Restore customer?' : 'Archive customer?', message: `${archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.firstName} ${archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.lastName} ${(archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.archived) ? 'will be active again.' : 'will be archived. History is preserved.'}`, confirmLabel: (archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.archived) ? 'Restore' : 'Archive', danger: !(archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.archived), busy: archiveMut.isPending, onCancel: () => setArchiveTarget(null), onConfirm: () => archiveTarget && archiveMut.mutate(archiveTarget) })] }));
}
