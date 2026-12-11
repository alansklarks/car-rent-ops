var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, Spinner, StatusBadge, errorMessage, usePagination } from '../components/ui';
import { MAINTENANCE_TYPES } from '../types/api';
import { fmtDate, fmtMoney, numOrNull } from '../utils/format';
const EMPTY = {
    vehicleId: '', maintenanceType: 'Oil change', description: '', serviceProvider: '', cost: '',
    performedDate: '', mileage: '', nextMaintenanceDate: '', nextMaintenanceMileage: '', status: 'SCHEDULED', notes: '',
};
function MaintModal({ open, initial, onClose }) {
    const toast = useToast();
    const qc = useQueryClient();
    const [form, setForm] = useState(EMPTY);
    const [error, setError] = useState('');
    const vehiclesQ = useQuery({ queryKey: ['vehicles'], queryFn: () => api.get('/api/vehicles'), enabled: open });
    useEffect(() => {
        var _a, _b, _c;
        if (!open)
            return;
        setError('');
        setForm(initial ? {
            vehicleId: String(initial.vehicleId), maintenanceType: initial.maintenanceType, description: initial.description || '',
            serviceProvider: initial.serviceProvider || '', cost: ((_a = initial.cost) === null || _a === void 0 ? void 0 : _a.toString()) || '',
            performedDate: initial.performedDate || '', mileage: ((_b = initial.mileage) === null || _b === void 0 ? void 0 : _b.toString()) || '',
            nextMaintenanceDate: initial.nextMaintenanceDate || '', nextMaintenanceMileage: ((_c = initial.nextMaintenanceMileage) === null || _c === void 0 ? void 0 : _c.toString()) || '',
            status: initial.status, notes: initial.notes || '',
        } : EMPTY);
    }, [open, initial]);
    const set = (k) => (e) => setForm((f) => (Object.assign(Object.assign({}, f), { [k]: e.target.value })));
    const saveMut = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
            const body = {
                vehicleId: Number(form.vehicleId), maintenanceType: form.maintenanceType.trim(), description: form.description || null,
                serviceProvider: form.serviceProvider || null, cost: numOrNull(form.cost),
                performedDate: form.performedDate || null, mileage: numOrNull(form.mileage),
                nextMaintenanceDate: form.nextMaintenanceDate || null, nextMaintenanceMileage: numOrNull(form.nextMaintenanceMileage),
                status: form.status, notes: form.notes || null,
            };
            return initial ? api.put(`/api/maintenance/${initial.id}`, body) : api.post('/api/maintenance', body);
        }),
        onSuccess: () => { toast('Maintenance saved.', 'success'); qc.invalidateQueries({ queryKey: ['maintenance'] }); qc.invalidateQueries({ queryKey: ['vehicles'] }); onClose(); },
        onError: (e) => setError(errorMessage(e)),
    });
    return (_jsx(Modal, { open: open, title: initial ? 'Edit maintenance record' : 'Add maintenance record', onClose: onClose, wide: true, children: _jsxs("form", { className: "grid sm:grid-cols-2 gap-3", onSubmit: (e) => {
                e.preventDefault();
                if (!form.vehicleId) {
                    setError('Select a vehicle.');
                    return;
                }
                if (!form.maintenanceType.trim()) {
                    setError('Maintenance type is required.');
                    return;
                }
                setError('');
                saveMut.mutate();
            }, children: [_jsx(Field, { label: "Vehicle *", children: _jsxs("select", { className: "select", value: form.vehicleId, onChange: set('vehicleId'), required: true, children: [_jsx("option", { value: "", children: "Select vehicle\u2026" }), (vehiclesQ.data || []).map((v) => _jsxs("option", { value: v.id, children: [v.manufacturer, " ", v.model, " (", v.registrationNumber, ")"] }, v.id))] }) }), _jsxs(Field, { label: "Type *", children: [_jsx("input", { className: "input", list: "maint-types", value: form.maintenanceType, onChange: set('maintenanceType'), required: true }), _jsx("datalist", { id: "maint-types", children: MAINTENANCE_TYPES.map((t) => _jsx("option", { value: t }, t)) })] }), _jsx(Field, { label: "Description", children: _jsx("input", { className: "input", value: form.description, onChange: set('description') }) }), _jsx(Field, { label: "Service provider", children: _jsx("input", { className: "input", value: form.serviceProvider, onChange: set('serviceProvider') }) }), _jsx(Field, { label: "Cost", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: form.cost, onChange: set('cost') }) }), _jsx(Field, { label: "Status", children: _jsxs("select", { className: "select", value: form.status, onChange: set('status'), children: [_jsx("option", { value: "SCHEDULED", children: "Scheduled" }), _jsx("option", { value: "COMPLETED", children: "Completed" }), _jsx("option", { value: "IN_PROGRESS", children: "In progress" }), _jsx("option", { value: "CANCELLED", children: "Cancelled" })] }) }), _jsx(Field, { label: "Performed date", children: _jsx("input", { className: "input", type: "date", value: form.performedDate, onChange: set('performedDate') }) }), _jsx(Field, { label: "Mileage at service", children: _jsx("input", { className: "input", type: "number", min: "0", value: form.mileage, onChange: set('mileage') }) }), _jsx(Field, { label: "Next maintenance date", children: _jsx("input", { className: "input", type: "date", value: form.nextMaintenanceDate, onChange: set('nextMaintenanceDate') }) }), _jsx(Field, { label: "Next maintenance mileage", children: _jsx("input", { className: "input", type: "number", min: "0", value: form.nextMaintenanceMileage, onChange: set('nextMaintenanceMileage') }) }), _jsx("div", { className: "sm:col-span-2", children: _jsx(Field, { label: "Notes", children: _jsx("textarea", { className: "input", rows: 2, value: form.notes, onChange: set('notes') }) }) }), error ? _jsx("p", { className: "sm:col-span-2 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "sm:col-span-2 flex justify-end gap-2", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: onClose, children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: saveMut.isPending, children: saveMut.isPending ? 'Saving…' : 'Save record' })] })] }) }));
}
function CompleteModal({ target, onClose }) {
    const toast = useToast();
    const qc = useQueryClient();
    const [form, setForm] = useState({ maintenanceType: '', description: '', serviceProvider: '', cost: '', performedDate: '', mileage: '', nextMaintenanceDate: '', nextMaintenanceMileage: '', notes: '' });
    const [error, setError] = useState('');
    useEffect(() => {
        var _a, _b, _c;
        if (target) {
            setError('');
            setForm({
                maintenanceType: target.maintenanceType, description: target.description || '', serviceProvider: target.serviceProvider || '',
                cost: ((_a = target.cost) === null || _a === void 0 ? void 0 : _a.toString()) || '', performedDate: target.performedDate || new Date().toISOString().slice(0, 10),
                mileage: ((_b = target.mileage) === null || _b === void 0 ? void 0 : _b.toString()) || '', nextMaintenanceDate: target.nextMaintenanceDate || '',
                nextMaintenanceMileage: ((_c = target.nextMaintenanceMileage) === null || _c === void 0 ? void 0 : _c.toString()) || '', notes: target.notes || '',
            });
        }
    }, [target]);
    const mut = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
            return api.post(`/api/maintenance/${target.id}/complete`, {
                vehicleId: target.vehicleId, maintenanceType: form.maintenanceType, description: form.description || null,
                serviceProvider: form.serviceProvider || null, cost: numOrNull(form.cost), performedDate: form.performedDate || null,
                mileage: numOrNull(form.mileage), nextMaintenanceDate: form.nextMaintenanceDate || null,
                nextMaintenanceMileage: numOrNull(form.nextMaintenanceMileage), status: 'COMPLETED', notes: form.notes || null,
            });
        }),
        onSuccess: () => { toast('Maintenance completed (expense recorded).', 'success'); qc.invalidateQueries({ queryKey: ['maintenance'] }); qc.invalidateQueries({ queryKey: ['expenses'] }); qc.invalidateQueries({ queryKey: ['vehicles'] }); onClose(); },
        onError: (e) => setError(errorMessage(e)),
    });
    const set = (k) => (e) => setForm((f) => (Object.assign(Object.assign({}, f), { [k]: e.target.value })));
    return (_jsx(Modal, { open: !!target, title: target ? `Complete: ${target.maintenanceType}` : '', onClose: onClose, wide: true, children: target ? (_jsxs("form", { className: "grid sm:grid-cols-2 gap-3", onSubmit: (e) => { e.preventDefault(); mut.mutate(); }, children: [_jsx(Field, { label: "Type", children: _jsx("input", { className: "input", value: form.maintenanceType, onChange: set('maintenanceType'), required: true }) }), _jsx(Field, { label: "Performed date", children: _jsx("input", { className: "input", type: "date", value: form.performedDate, onChange: set('performedDate') }) }), _jsx(Field, { label: "Cost", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: form.cost, onChange: set('cost') }) }), _jsx(Field, { label: "Mileage", children: _jsx("input", { className: "input", type: "number", min: "0", value: form.mileage, onChange: set('mileage') }) }), _jsx(Field, { label: "Service provider", children: _jsx("input", { className: "input", value: form.serviceProvider, onChange: set('serviceProvider') }) }), _jsx(Field, { label: "Next maintenance date", children: _jsx("input", { className: "input", type: "date", value: form.nextMaintenanceDate, onChange: set('nextMaintenanceDate') }) }), _jsx(Field, { label: "Next mileage", children: _jsx("input", { className: "input", type: "number", min: "0", value: form.nextMaintenanceMileage, onChange: set('nextMaintenanceMileage') }) }), _jsx(Field, { label: "Description", children: _jsx("input", { className: "input", value: form.description, onChange: set('description') }) }), error ? _jsx("p", { className: "sm:col-span-2 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsx("p", { className: "sm:col-span-2 text-xs text-slate-400", children: "Completing records a MAINTENANCE expense and updates the vehicle\u2019s next-maintenance mileages." }), _jsxs("div", { className: "sm:col-span-2 flex justify-end gap-2", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: onClose, children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: mut.isPending, children: mut.isPending ? 'Saving…' : 'Mark complete' })] })] })) : null }));
}
function ServicesCatalog() {
    const { user } = useAuth();
    const toast = useToast();
    const qc = useQueryClient();
    const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER']);
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({ name: '', description: '', price: '', active: true });
    const [error, setError] = useState('');
    const [deleteTarget, setDeleteTarget] = useState(null);
    const servicesQ = useQuery({ queryKey: ['services'], queryFn: () => api.get('/api/maintenance/services'), placeholderData: keepPreviousData });
    const openCreate = () => { setEditing(null); setForm({ name: '', description: '', price: '', active: true }); setError(''); setFormOpen(true); };
    const openEdit = (s) => { setEditing(s); setForm({ name: s.name, description: s.description || '', price: String(s.price), active: s.active }); setError(''); setFormOpen(true); };
    const saveMut = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
            const body = { name: form.name.trim(), description: form.description || null, price: numOrNull(form.price), active: form.active };
            return editing ? api.put(`/api/maintenance/services/${editing.id}`, body) : api.post('/api/maintenance/services', body);
        }),
        onSuccess: () => { toast('Service saved.', 'success'); qc.invalidateQueries({ queryKey: ['services'] }); qc.invalidateQueries({ queryKey: ['services-active'] }); setFormOpen(false); },
        onError: (e) => setError(errorMessage(e)),
    });
    const deleteMut = useMutation({
        mutationFn: (id) => api.del(`/api/maintenance/services/${id}`),
        onSuccess: () => { toast('Service deleted.', 'success'); qc.invalidateQueries({ queryKey: ['services'] }); qc.invalidateQueries({ queryKey: ['services-active'] }); setDeleteTarget(null); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    return (_jsxs("div", { children: [_jsxs("div", { className: "flex justify-between items-center mb-3", children: [_jsx("p", { className: "text-sm text-slate-500 dark:text-slate-400", children: "Attachable extras (child seat, GPS, additional driver, \u2026) with prices." }), canEdit ? _jsx("button", { className: "btn-primary btn-sm", onClick: openCreate, children: "Add service" }) : null] }), servicesQ.isLoading ? _jsx(Spinner, {}) : servicesQ.isError ? _jsx(ErrorState, { message: errorMessage(servicesQ.error), onRetry: () => servicesQ.refetch() }) : (servicesQ.data || []).length === 0 ? (_jsx(EmptyState, { title: "No additional services yet" })) : (_jsx("div", { className: "card overflow-x-auto", children: _jsxs("table", { className: "w-full min-w-[560px]", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-slate-200 dark:border-slate-700", children: [_jsx("th", { className: "th", children: "Name" }), _jsx("th", { className: "th", children: "Description" }), _jsx("th", { className: "th text-right", children: "Price" }), _jsx("th", { className: "th", children: "Active" }), _jsx("th", { className: "th text-right", children: "Actions" })] }) }), _jsx("tbody", { children: (servicesQ.data || []).map((s) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800", children: [_jsx("td", { className: "td font-medium", children: s.name }), _jsx("td", { className: "td", children: s.description || '—' }), _jsx("td", { className: "td text-right", children: fmtMoney(s.price) }), _jsx("td", { className: "td", children: s.active ? 'Yes' : 'No' }), _jsx("td", { className: "td", children: _jsxs("div", { className: "flex gap-1 justify-end", children: [canEdit ? _jsx("button", { className: "btn-secondary btn-sm", onClick: () => openEdit(s), children: "Edit" }) : null, canEdit ? _jsx("button", { className: "btn-ghost btn-sm text-red-600 dark:text-red-400", onClick: () => setDeleteTarget(s), children: "Delete" }) : null] }) })] }, s.id))) })] }) })), _jsx(Modal, { open: formOpen, title: editing ? 'Edit service' : 'Add service', onClose: () => setFormOpen(false), children: _jsxs("form", { className: "grid gap-3", onSubmit: (e) => { e.preventDefault(); if (!form.name.trim()) {
                        setError('Name is required.');
                        return;
                    } if (numOrNull(form.price) === null) {
                        setError('Price is required.');
                        return;
                    } setError(''); saveMut.mutate(); }, children: [_jsx(Field, { label: "Name *", children: _jsx("input", { className: "input", value: form.name, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { name: e.target.value })), required: true }) }), _jsx(Field, { label: "Description", children: _jsx("input", { className: "input", value: form.description, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { description: e.target.value })) }) }), _jsx(Field, { label: "Price *", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: form.price, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { price: e.target.value })), required: true }) }), _jsxs("label", { className: "flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300", children: [_jsx("input", { type: "checkbox", checked: form.active, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { active: e.target.checked })) }), " Active (offered at booking)"] }), error ? _jsx("p", { className: "text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "flex justify-end gap-2", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: () => setFormOpen(false), children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: saveMut.isPending, children: saveMut.isPending ? 'Saving…' : 'Save service' })] })] }) }), _jsx(ConfirmDialog, { open: !!deleteTarget, title: "Delete service?", message: `“${deleteTarget === null || deleteTarget === void 0 ? void 0 : deleteTarget.name}” will be removed from the catalog. Existing reservations keep their price snapshots.`, confirmLabel: "Delete", danger: true, busy: deleteMut.isPending, onCancel: () => setDeleteTarget(null), onConfirm: () => deleteTarget && deleteMut.mutate(deleteTarget.id) })] }));
}
export default function MaintenancePage() {
    const { user } = useAuth();
    const toast = useToast();
    const qc = useQueryClient();
    const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER']);
    const [tab, setTab] = useState('records');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [completing, setCompleting] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const maintQ = useQuery({
        queryKey: ['maintenance', tab],
        queryFn: () => api.get(tab === 'scheduled' ? '/api/maintenance/scheduled' : '/api/maintenance'),
        placeholderData: keepPreviousData,
        enabled: tab !== 'services',
    });
    const items = maintQ.data || [];
    const { page, setPage, pageItems } = usePagination(items, 10);
    const deleteMut = useMutation({
        mutationFn: (id) => api.del(`/api/maintenance/${id}`),
        onSuccess: () => { toast('Maintenance record deleted.', 'success'); qc.invalidateQueries({ queryKey: ['maintenance'] }); setDeleteTarget(null); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Maintenance", subtitle: "Vehicle servicing, inspections and the additional-services catalog", actions: canEdit && tab !== 'services' ? _jsx("button", { className: "btn-primary", onClick: () => { setEditing(null); setFormOpen(true); }, children: "Add record" }) : undefined }), _jsx("div", { className: "flex gap-1 mb-4", children: ['records', 'scheduled', 'services'].map((t) => (_jsx("button", { className: tab === t ? 'btn-primary btn-sm capitalize' : 'btn-secondary btn-sm capitalize', onClick: () => setTab(t), children: t === 'services' ? 'Services catalog' : t }, t))) }), tab === 'services' ? _jsx(ServicesCatalog, {}) : (_jsxs(_Fragment, { children: [maintQ.isLoading ? _jsx(Spinner, {}) : maintQ.isError ? _jsx(ErrorState, { message: errorMessage(maintQ.error), onRetry: () => maintQ.refetch() }) : items.length === 0 ? (_jsx("div", { className: "card", children: _jsx(EmptyState, { title: tab === 'scheduled' ? 'Nothing scheduled' : 'No maintenance records yet' }) })) : (_jsx("div", { className: "card overflow-x-auto", children: _jsxs("table", { className: "w-full min-w-[820px]", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-slate-200 dark:border-slate-700", children: [_jsx("th", { className: "th", children: "Vehicle" }), _jsx("th", { className: "th", children: "Type" }), _jsx("th", { className: "th", children: "Performed" }), _jsx("th", { className: "th", children: "Status" }), _jsx("th", { className: "th text-right", children: "Cost" }), _jsx("th", { className: "th", children: "Next due" }), _jsx("th", { className: "th text-right", children: "Actions" })] }) }), _jsx("tbody", { children: pageItems.map((m) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50", children: [_jsx("td", { className: "td", children: m.vehicleLabel }), _jsxs("td", { className: "td", children: [m.maintenanceType, m.description ? _jsx("span", { className: "block text-xs text-slate-400", children: m.description }) : null] }), _jsx("td", { className: "td", children: fmtDate(m.performedDate) }), _jsx("td", { className: "td", children: _jsx(StatusBadge, { status: m.status }) }), _jsx("td", { className: "td text-right", children: fmtMoney(m.cost) }), _jsxs("td", { className: "td", children: [fmtDate(m.nextMaintenanceDate), m.nextMaintenanceMileage ? ` · ${m.nextMaintenanceMileage} km` : ''] }), _jsx("td", { className: "td", children: _jsxs("div", { className: "flex gap-1 justify-end", children: [canEdit && m.status !== 'COMPLETED' ? _jsx("button", { className: "btn-primary btn-sm", onClick: () => setCompleting(m), children: "Complete" }) : null, canEdit ? _jsx("button", { className: "btn-secondary btn-sm", onClick: () => { setEditing(m); setFormOpen(true); }, children: "Edit" }) : null, canEdit ? _jsx("button", { className: "btn-ghost btn-sm text-red-600 dark:text-red-400", onClick: () => setDeleteTarget(m), children: "Delete" }) : null] }) })] }, m.id))) })] }) })), _jsx(Pagination, { page: page, pageSize: 10, total: items.length, onPage: setPage })] })), _jsx(MaintModal, { open: formOpen, initial: editing, onClose: () => setFormOpen(false) }), _jsx(CompleteModal, { target: completing, onClose: () => setCompleting(null) }), _jsx(ConfirmDialog, { open: !!deleteTarget, title: "Delete maintenance record?", message: `${deleteTarget === null || deleteTarget === void 0 ? void 0 : deleteTarget.maintenanceType} for ${deleteTarget === null || deleteTarget === void 0 ? void 0 : deleteTarget.vehicleLabel} will be permanently deleted.`, confirmLabel: "Delete", danger: true, busy: deleteMut.isPending, onCancel: () => setDeleteTarget(null), onConfirm: () => deleteTarget && deleteMut.mutate(deleteTarget.id) })] }));
}
