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
import { FUEL_TYPES, TRANSMISSIONS, VEHICLE_CATEGORIES, VEHICLE_STATUSES } from '../types/api';
import { daysFromNow, fmtDate, fmtMoney, fmtNum, humanize } from '../utils/format';
const EMPTY_FORM = {
    registrationNumber: '', vin: '', manufacturer: '', model: '', productionYear: '', category: 'SEDAN', color: '',
    fuelType: 'PETROL', transmission: 'AUTOMATIC', seats: '', mileage: '', engineCapacityCc: '', purchaseDate: '',
    purchasePrice: '', dailyRentalPrice: '', weeklyRentalPrice: '', monthlyRentalPrice: '', description: '',
    status: 'AVAILABLE', registrationExpirationDate: '', insuranceExpirationDate: '', inspectionExpirationDate: '',
    nextMaintenanceDate: '', nextMaintenanceMileage: '',
};
function toForm(v) {
    var _a, _b, _c, _e, _f, _g, _h, _j, _k;
    return {
        registrationNumber: v.registrationNumber, vin: v.vin || '', manufacturer: v.manufacturer, model: v.model,
        productionYear: ((_a = v.productionYear) === null || _a === void 0 ? void 0 : _a.toString()) || '', category: v.category || 'SEDAN', color: v.color || '',
        fuelType: v.fuelType || 'PETROL', transmission: v.transmission || 'AUTOMATIC', seats: ((_b = v.seats) === null || _b === void 0 ? void 0 : _b.toString()) || '',
        mileage: ((_c = v.mileage) === null || _c === void 0 ? void 0 : _c.toString()) || '', engineCapacityCc: ((_e = v.engineCapacityCc) === null || _e === void 0 ? void 0 : _e.toString()) || '',
        purchaseDate: v.purchaseDate || '', purchasePrice: ((_f = v.purchasePrice) === null || _f === void 0 ? void 0 : _f.toString()) || '',
        dailyRentalPrice: ((_g = v.dailyRentalPrice) === null || _g === void 0 ? void 0 : _g.toString()) || '', weeklyRentalPrice: ((_h = v.weeklyRentalPrice) === null || _h === void 0 ? void 0 : _h.toString()) || '',
        monthlyRentalPrice: ((_j = v.monthlyRentalPrice) === null || _j === void 0 ? void 0 : _j.toString()) || '', description: v.description || '',
        status: v.status, registrationExpirationDate: v.registrationExpirationDate || '',
        insuranceExpirationDate: v.insuranceExpirationDate || '', inspectionExpirationDate: v.inspectionExpirationDate || '',
        nextMaintenanceDate: v.nextMaintenanceDate || '', nextMaintenanceMileage: ((_k = v.nextMaintenanceMileage) === null || _k === void 0 ? void 0 : _k.toString()) || '',
    };
}
function num(v) { const n = Number(v); return v === '' || isNaN(n) ? null : n; }
function VehicleFormModal({ open, initial, onClose }) {
    const toast = useToast();
    const qc = useQueryClient();
    const [form, setForm] = useState(EMPTY_FORM);
    const [error, setError] = useState('');
    useEffect(() => { if (open) {
        setForm(initial ? toForm(initial) : EMPTY_FORM);
        setError('');
    } }, [open, initial]);
    const set = (k) => (e) => setForm((f) => (Object.assign(Object.assign({}, f), { [k]: e.target.value })));
    const save = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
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
            return initial ? api.put(`/api/vehicles/${initial.id}`, body) : api.post('/api/vehicles', body);
        }),
        onSuccess: () => { toast(initial ? 'Vehicle updated.' : 'Vehicle added.', 'success'); qc.invalidateQueries({ queryKey: ['vehicles'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); onClose(); },
        onError: (e) => setError(errorMessage(e)),
    });
    const submit = (e) => {
        e.preventDefault();
        if (!form.registrationNumber.trim() || !form.manufacturer.trim() || !form.model.trim()) {
            setError('Registration, manufacturer and model are required.');
            return;
        }
        if (num(form.dailyRentalPrice) === null) {
            setError('Daily rental price is required.');
            return;
        }
        save.mutate();
    };
    return (_jsx(Modal, { open: open, title: initial ? `Edit ${initial.registrationNumber}` : 'Add vehicle', onClose: onClose, wide: true, children: _jsxs("form", { onSubmit: submit, className: "grid sm:grid-cols-2 gap-3", children: [_jsx(Field, { label: "Registration number *", children: _jsx("input", { className: "input", value: form.registrationNumber, onChange: set('registrationNumber'), required: true }) }), _jsx(Field, { label: "VIN / chassis", children: _jsx("input", { className: "input", value: form.vin, onChange: set('vin') }) }), _jsx(Field, { label: "Manufacturer *", children: _jsx("input", { className: "input", value: form.manufacturer, onChange: set('manufacturer'), required: true }) }), _jsx(Field, { label: "Model *", children: _jsx("input", { className: "input", value: form.model, onChange: set('model'), required: true }) }), _jsx(Field, { label: "Production year", children: _jsx("input", { className: "input", type: "number", min: "1900", max: "2100", value: form.productionYear, onChange: set('productionYear') }) }), _jsx(Field, { label: "Category", children: _jsx("select", { className: "select", value: form.category, onChange: set('category'), children: VEHICLE_CATEGORIES.map((c) => _jsx("option", { value: c, children: humanize(c) }, c)) }) }), _jsx(Field, { label: "Color", children: _jsx("input", { className: "input", value: form.color, onChange: set('color') }) }), _jsx(Field, { label: "Fuel type", children: _jsx("select", { className: "select", value: form.fuelType, onChange: set('fuelType'), children: FUEL_TYPES.map((c) => _jsx("option", { value: c, children: humanize(c) }, c)) }) }), _jsx(Field, { label: "Transmission", children: _jsx("select", { className: "select", value: form.transmission, onChange: set('transmission'), children: TRANSMISSIONS.map((c) => _jsx("option", { value: c, children: humanize(c) }, c)) }) }), _jsx(Field, { label: "Seats", children: _jsx("input", { className: "input", type: "number", min: "1", value: form.seats, onChange: set('seats') }) }), _jsx(Field, { label: "Mileage (km)", children: _jsx("input", { className: "input", type: "number", min: "0", value: form.mileage, onChange: set('mileage') }) }), _jsx(Field, { label: "Engine capacity (cc)", children: _jsx("input", { className: "input", type: "number", min: "0", value: form.engineCapacityCc, onChange: set('engineCapacityCc') }) }), _jsx(Field, { label: "Purchase date", children: _jsx("input", { className: "input", type: "date", value: form.purchaseDate, onChange: set('purchaseDate') }) }), _jsx(Field, { label: "Purchase price", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: form.purchasePrice, onChange: set('purchasePrice') }) }), _jsx(Field, { label: "Daily rental price *", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: form.dailyRentalPrice, onChange: set('dailyRentalPrice'), required: true }) }), _jsx(Field, { label: "Weekly rental price", hint: "Blank = 7 \u00D7 daily rate.", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: form.weeklyRentalPrice, onChange: set('weeklyRentalPrice') }) }), _jsx(Field, { label: "Monthly rental price", hint: "Blank = 30 \u00D7 daily rate.", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: form.monthlyRentalPrice, onChange: set('monthlyRentalPrice') }) }), _jsx(Field, { label: "Status", children: _jsx("select", { className: "select", value: form.status, onChange: set('status'), children: VEHICLE_STATUSES.map((s) => _jsx("option", { value: s, children: humanize(s) }, s)) }) }), _jsx(Field, { label: "Registration expires", children: _jsx("input", { className: "input", type: "date", value: form.registrationExpirationDate, onChange: set('registrationExpirationDate') }) }), _jsx(Field, { label: "Insurance expires", children: _jsx("input", { className: "input", type: "date", value: form.insuranceExpirationDate, onChange: set('insuranceExpirationDate') }) }), _jsx(Field, { label: "Inspection expires", children: _jsx("input", { className: "input", type: "date", value: form.inspectionExpirationDate, onChange: set('inspectionExpirationDate') }) }), _jsx(Field, { label: "Next maintenance", children: _jsx("input", { className: "input", type: "date", value: form.nextMaintenanceDate, onChange: set('nextMaintenanceDate') }) }), _jsx(Field, { label: "Next maintenance mileage", children: _jsx("input", { className: "input", type: "number", min: "0", value: form.nextMaintenanceMileage, onChange: set('nextMaintenanceMileage') }) }), _jsx("div", { className: "sm:col-span-2", children: _jsx(Field, { label: "Description", children: _jsx("textarea", { className: "input", rows: 2, value: form.description, onChange: set('description') }) }) }), error ? _jsx("p", { className: "sm:col-span-2 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "sm:col-span-2 flex justify-end gap-2", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: onClose, children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: save.isPending, children: save.isPending ? 'Saving…' : 'Save vehicle' })] })] }) }));
}
function DocUpload({ title, onUpload }) {
    const toast = useToast();
    const [type, setType] = useState('OTHER');
    const [exp, setExp] = useState('');
    const [busy, setBusy] = useState(false);
    return (_jsxs("div", { className: "flex flex-wrap items-end gap-2 mt-3", children: [_jsx(Field, { label: `${title} type`, children: _jsxs("select", { className: "select", value: type, onChange: (e) => setType(e.target.value), children: [_jsx("option", { value: "REGISTRATION", children: "Registration" }), _jsx("option", { value: "INSURANCE", children: "Insurance" }), _jsx("option", { value: "INSPECTION", children: "Technical inspection" }), _jsx("option", { value: "IDENTITY", children: "Identity document" }), _jsx("option", { value: "DRIVING_LICENSE", children: "Driving license" }), _jsx("option", { value: "OTHER", children: "Other" })] }) }), _jsx(Field, { label: "Expiration (optional)", children: _jsx("input", { className: "input", type: "date", value: exp, onChange: (e) => setExp(e.target.value) }) }), _jsxs("label", { className: "btn-secondary cursor-pointer", children: [busy ? 'Uploading…' : `Upload ${title.toLowerCase()}`, _jsx("input", { type: "file", className: "hidden", accept: ".pdf,.jpg,.jpeg,.png,.webp", disabled: busy, onChange: (e) => __awaiter(this, void 0, void 0, function* () {
                            var _a;
                            const f = (_a = e.target.files) === null || _a === void 0 ? void 0 : _a[0];
                            e.target.value = '';
                            if (!f)
                                return;
                            setBusy(true);
                            try {
                                yield onUpload(f, type, exp);
                                toast('File uploaded.', 'success');
                            }
                            catch (err) {
                                toast(errorMessage(err), 'error');
                            }
                            finally {
                                setBusy(false);
                            }
                        }) })] })] }));
}
function VehicleDetail({ vehicle, onClose, onEdit }) {
    const toast = useToast();
    const qc = useQueryClient();
    const [tab, setTab] = useState('details');
    const nowId = vehicle.id;
    const photosQ = useQuery({
        queryKey: ['vehicle-photos', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/photos`), enabled: tab === 'photos',
    });
    const docsQ = useQuery({
        queryKey: ['vehicle-docs', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/documents`), enabled: tab === 'documents',
    });
    const rentalsQ = useQuery({
        queryKey: ['vehicle-rentals', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/rentals`), enabled: tab === 'rentals',
    });
    const maintQ = useQuery({
        queryKey: ['vehicle-maint', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/maintenance`), enabled: tab === 'maintenance',
    });
    const revenueQ = useQuery({
        queryKey: ['vehicle-revenue', nowId], queryFn: () => api.get(`/api/vehicles/${nowId}/revenue`), enabled: tab === 'revenue',
    });
    const refreshAll = () => { qc.invalidateQueries({ queryKey: ['vehicles'] }); qc.invalidateQueries({ queryKey: ['vehicle-photos', nowId] }); qc.invalidateQueries({ queryKey: ['vehicle-docs', nowId] }); };
    return (_jsxs(Modal, { open: true, title: `${vehicle.manufacturer} ${vehicle.model} · ${vehicle.registrationNumber}`, onClose: onClose, wide: true, children: [_jsxs("div", { className: "flex flex-wrap gap-1 mb-4", role: "tablist", children: [['details', 'photos', 'documents', 'rentals', 'maintenance', 'revenue'].map((t) => (_jsx("button", { role: "tab", "aria-selected": tab === t, className: tab === t ? 'btn-primary btn-sm' : 'btn-secondary btn-sm', onClick: () => setTab(t), children: humanize(t) }, t))), _jsx("button", { className: "btn-ghost btn-sm ml-auto", onClick: () => onEdit(vehicle), children: "Edit vehicle" })] }), tab === 'details' ? (_jsxs("div", { children: [_jsxs("div", { className: "grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm", children: [_jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Status:" }), " ", _jsx(StatusBadge, { status: vehicle.status }), vehicle.archived ? ' (archived)' : ''] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Category:" }), " ", humanize(vehicle.category)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Year:" }), " ", vehicle.productionYear || '—'] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Color:" }), " ", vehicle.color || '—'] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Fuel / transmission:" }), " ", humanize(vehicle.fuelType), " \u00B7 ", humanize(vehicle.transmission)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Seats / engine:" }), " ", vehicle.seats || '—', " \u00B7 ", vehicle.engineCapacityCc ? `${vehicle.engineCapacityCc} cc` : '—'] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Mileage:" }), " ", fmtNum(vehicle.mileage), " km"] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "VIN:" }), " ", vehicle.vin || '—'] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Daily / weekly / monthly:" }), " ", fmtMoney(vehicle.dailyRentalPrice), " \u00B7 ", fmtMoney(vehicle.weeklyRentalPrice), " \u00B7 ", fmtMoney(vehicle.monthlyRentalPrice)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Purchase:" }), " ", fmtDate(vehicle.purchaseDate), " \u00B7 ", fmtMoney(vehicle.purchasePrice)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Registration expires:" }), " ", fmtDate(vehicle.registrationExpirationDate)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Insurance expires:" }), " ", fmtDate(vehicle.insuranceExpirationDate)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Inspection expires:" }), " ", fmtDate(vehicle.inspectionExpirationDate)] }), _jsxs("p", { children: [_jsx("span", { className: "text-slate-400", children: "Next maintenance:" }), " ", fmtDate(vehicle.nextMaintenanceDate), vehicle.nextMaintenanceMileage ? ` at ${fmtNum(vehicle.nextMaintenanceMileage)} km` : ''] })] }), vehicle.description ? _jsx("p", { className: "text-sm mt-3 text-slate-600 dark:text-slate-300", children: vehicle.description }) : null, (vehicle.imagePaths || []).length ? (_jsx("div", { className: "mt-3", children: _jsxs("p", { className: "label", children: ["Photos on file: ", vehicle.imagePaths.length, " (see Photos tab to preview/download)"] }) })) : null] })) : null, tab === 'photos' ? (_jsxs("div", { children: [photosQ.isLoading ? _jsx(Spinner, {}) : (photosQ.data || []).length === 0 ? _jsx(EmptyState, { title: "No photos yet", hint: "Upload PNG/JPG/WebP/PDF up to 10 MB." }) : (_jsx("ul", { className: "grid sm:grid-cols-2 gap-2", children: (photosQ.data || []).map((ph) => (_jsxs("li", { className: "flex items-center justify-between gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-700", children: [_jsxs("span", { className: "text-sm truncate", children: [ph.fileName, ph.primaryImage ? ' · primary' : ''] }), _jsx("button", { className: "btn-secondary btn-sm shrink-0", onClick: () => download(`/api/documents/vehicle-photo/${ph.id}`, ph.fileName).catch((e) => toast(errorMessage(e), 'error')), children: "Preview / download" })] }, ph.id))) })), _jsx(DocUpload, { title: "Photo", onUpload: (file) => __awaiter(this, void 0, void 0, function* () {
                            const fd = new FormData();
                            fd.append('file', file);
                            yield upload(`/api/vehicles/${nowId}/photos`, fd);
                            refreshAll();
                        }) })] })) : null, tab === 'documents' ? (_jsxs("div", { children: [docsQ.isLoading ? _jsx(Spinner, {}) : (docsQ.data || []).length === 0 ? _jsx(EmptyState, { title: "No documents yet" }) : (_jsxs("table", { className: "w-full", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "th", children: "Type" }), _jsx("th", { className: "th", children: "File" }), _jsx("th", { className: "th", children: "Expires" }), _jsx("th", { className: "th" })] }) }), _jsx("tbody", { children: (docsQ.data || []).map((doc) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800", children: [_jsx("td", { className: "td", children: humanize(doc.documentType) }), _jsx("td", { className: "td", children: doc.fileName }), _jsx("td", { className: "td", children: fmtDate(doc.expirationDate) }), _jsx("td", { className: "td text-right", children: _jsx("button", { className: "btn-secondary btn-sm", onClick: () => download(`/api/documents/vehicle/${doc.id}`, doc.fileName).catch((e) => toast(errorMessage(e), 'error')), children: "Download" }) })] }, doc.id))) })] })), _jsx(DocUpload, { title: "Document", onUpload: (file, type, exp) => __awaiter(this, void 0, void 0, function* () {
                            const fd = new FormData();
                            fd.append('file', file);
                            fd.append('documentType', type);
                            if (exp)
                                fd.append('expirationDate', exp);
                            yield upload(`/api/vehicles/${nowId}/documents`, fd);
                            refreshAll();
                        }) })] })) : null, tab === 'rentals' ? (rentalsQ.isLoading ? _jsx(Spinner, {}) : (rentalsQ.data || []).length === 0 ? _jsx(EmptyState, { title: "No rentals yet" }) : (_jsxs("table", { className: "w-full", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "th", children: "Code" }), _jsx("th", { className: "th", children: "Customer" }), _jsx("th", { className: "th", children: "Start" }), _jsx("th", { className: "th", children: "Status" }), _jsx("th", { className: "th text-right", children: "Total" })] }) }), _jsx("tbody", { children: (rentalsQ.data || []).map((r) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800", children: [_jsx("td", { className: "td", children: r.code }), _jsx("td", { className: "td", children: r.customerName }), _jsx("td", { className: "td", children: fmtDate(r.startAt) }), _jsx("td", { className: "td", children: _jsx(StatusBadge, { status: r.status }) }), _jsx("td", { className: "td text-right", children: fmtMoney(r.totalAmount) })] }, r.id))) })] }))) : null, tab === 'maintenance' ? (maintQ.isLoading ? _jsx(Spinner, {}) : (maintQ.data || []).length === 0 ? _jsx(EmptyState, { title: "No maintenance records" }) : (_jsxs("table", { className: "w-full", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "th", children: "Type" }), _jsx("th", { className: "th", children: "Date" }), _jsx("th", { className: "th", children: "Status" }), _jsx("th", { className: "th text-right", children: "Cost" })] }) }), _jsx("tbody", { children: (maintQ.data || []).map((m) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800", children: [_jsx("td", { className: "td", children: m.maintenanceType }), _jsx("td", { className: "td", children: fmtDate(m.performedDate) }), _jsx("td", { className: "td", children: _jsx(StatusBadge, { status: m.status }) }), _jsx("td", { className: "td text-right", children: fmtMoney(m.cost) })] }, m.id))) })] }))) : null, tab === 'revenue' ? (revenueQ.isLoading ? _jsx(Spinner, {}) : revenueQ.isError ? _jsx(ErrorState, { message: errorMessage(revenueQ.error), onRetry: () => revenueQ.refetch() }) : (_jsx("div", { className: "text-sm space-y-1 text-slate-600 dark:text-slate-300", children: Object.entries(revenueQ.data || {}).map(([k, v]) => (_jsxs("p", { children: [_jsxs("span", { className: "text-slate-400", children: [humanize(k), ":"] }), " ", typeof v === 'number' ? fmtMoney(v) : String(v)] }, k))) }))) : null] }));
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
    const [sort, setSort] = useState({ key: 'label', dir: 1 });
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [detail, setDetail] = useState(null);
    const [archiveTarget, setArchiveTarget] = useState(null);
    useEffect(() => { setSearch(params.get('search') || ''); setStatus(params.get('status') || ''); }, [params]);
    const vehiclesQ = useQuery({
        queryKey: ['vehicles', showArchived],
        queryFn: () => api.get(`/api/vehicles${showArchived ? '?includeArchived=true' : ''}`),
        placeholderData: keepPreviousData,
    });
    const deduped = vehiclesQ.data || [];
    const filtered = deduped.filter((v) => (!search || `${v.manufacturer} ${v.model} ${v.registrationNumber} ${v.vin || ''}`.toLowerCase().includes(search.toLowerCase())) &&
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
    const onSort = (k) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 1 ? -1 : 1 } : { key: k, dir: 1 }));
    const invalidate = () => { qc.invalidateQueries({ queryKey: ['vehicles'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); };
    const archiveMut = useMutation({
        mutationFn: (v) => api.post(`/api/vehicles/${v.id}/${v.archived ? 'restore' : 'archive'}`),
        onSuccess: (_d, v) => { toast(v.archived ? 'Vehicle restored.' : 'Vehicle archived.', 'success'); invalidate(); setArchiveTarget(null); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const statusMut = useMutation({
        mutationFn: (args) => api.post(`/api/vehicles/${args.id}/status`, { status: args.status }),
        onSuccess: () => { toast('Vehicle status updated.', 'success'); invalidate(); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Vehicles", subtitle: "Fleet, pricing and documents", actions: canEdit ? _jsx("button", { className: "btn-primary", onClick: () => { setEditing(null); setFormOpen(true); }, children: "Add vehicle" }) : undefined }), _jsxs("div", { className: "card p-3 mb-4 flex flex-wrap gap-2 items-end", children: [_jsxs("div", { className: "flex-1 min-w-[180px]", children: [_jsx("label", { className: "label", children: "Search" }), _jsx("input", { className: "input", placeholder: "Make, model, registration, VIN\u2026", value: search, onChange: (e) => { setSearch(e.target.value); setParams((p) => { const n = new URLSearchParams(p); if (e.target.value)
                                    n.set('search', e.target.value);
                                else
                                    n.delete('search'); return n; }, { replace: true }); } })] }), _jsx(Field, { label: "Status", children: _jsxs("select", { className: "select", value: status, onChange: (e) => setStatus(e.target.value), children: [_jsx("option", { value: "", children: "All statuses" }), VEHICLE_STATUSES.map((s) => _jsx("option", { value: s, children: humanize(s) }, s))] }) }), _jsx(Field, { label: "Category", children: _jsxs("select", { className: "select", value: category, onChange: (e) => setCategory(e.target.value), children: [_jsx("option", { value: "", children: "All categories" }), VEHICLE_CATEGORIES.map((c) => _jsx("option", { value: c, children: humanize(c) }, c))] }) }), _jsxs("label", { className: "flex items-center gap-2 text-sm pb-2 text-slate-600 dark:text-slate-300", children: [_jsx("input", { type: "checkbox", checked: showArchived, onChange: (e) => setShowArchived(e.target.checked) }), " Show archived"] })] }), vehiclesQ.isLoading ? _jsx(Spinner, {}) : vehiclesQ.isError ? _jsx(ErrorState, { message: errorMessage(vehiclesQ.error), onRetry: () => vehiclesQ.refetch() }) : sorted.length === 0 ? (_jsx("div", { className: "card", children: _jsx(EmptyState, { title: "No vehicles match these filters", hint: "Add a vehicle or clear the filters." }) })) : (_jsx("div", { className: "card overflow-x-auto", children: _jsxs("table", { className: "w-full min-w-[760px]", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-slate-200 dark:border-slate-700", children: [_jsx(SortTh, { label: "Vehicle", sortKey: "label", current: sort.key, direction: sort.dir, onSort: onSort }), _jsx(SortTh, { label: "Registration", sortKey: "reg", current: sort.key, direction: sort.dir, onSort: onSort }), _jsx("th", { className: "th", children: "Category" }), _jsx("th", { className: "th", children: "Status" }), _jsx(SortTh, { label: "Daily price", sortKey: "price", current: sort.key, direction: sort.dir, onSort: onSort }), _jsx(SortTh, { label: "Mileage", sortKey: "mileage", current: sort.key, direction: sort.dir, onSort: onSort }), _jsx("th", { className: "th", children: "Expiries" }), _jsx("th", { className: "th text-right", children: "Actions" })] }) }), _jsx("tbody", { children: pageItems.map((v) => {
                                const soon = [v.insuranceExpirationDate, v.registrationExpirationDate, v.inspectionExpirationDate, v.nextMaintenanceDate]
                                    .map(daysFromNow).filter((x) => x !== null && x <= 30 && x >= -365);
                                return (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50", children: [_jsxs("td", { className: "td font-medium", children: [v.manufacturer, " ", v.model, v.productionYear ? ` (${v.productionYear})` : ''] }), _jsx("td", { className: "td", children: v.registrationNumber }), _jsx("td", { className: "td", children: humanize(v.category) }), _jsxs("td", { className: "td", children: [_jsx(StatusBadge, { status: v.status }), v.archived ? _jsx("span", { className: "text-xs text-slate-400 ml-1", children: "archived" }) : null] }), _jsx("td", { className: "td", children: fmtMoney(v.dailyRentalPrice) }), _jsx("td", { className: "td", children: fmtNum(v.mileage) }), _jsx("td", { className: "td", children: soon.length ? _jsx("span", { className: "text-amber-700 dark:text-amber-300 text-xs font-medium", children: "Due within 30 days" }) : _jsx("span", { className: "text-slate-400 text-xs", children: "\u2014" }) }), _jsx("td", { className: "td", children: _jsxs("div", { className: "flex gap-1 justify-end flex-wrap", children: [_jsx("button", { className: "btn-secondary btn-sm", onClick: () => setDetail(v), children: "View" }), canEdit ? _jsx("button", { className: "btn-secondary btn-sm", onClick: () => { setEditing(v); setFormOpen(true); }, children: "Edit" }) : null, canEdit ? (_jsx("select", { className: "select !w-auto !py-1 text-xs", value: v.status, "aria-label": "Change status", onChange: (e) => statusMut.mutate({ id: v.id, status: e.target.value }), children: VEHICLE_STATUSES.map((s) => _jsx("option", { value: s, children: humanize(s) }, s)) })) : null, canEdit ? _jsx("button", { className: "btn-ghost btn-sm", onClick: () => setArchiveTarget(v), children: v.archived ? 'Restore' : 'Archive' }) : null] }) })] }, v.id));
                            }) })] }) })), _jsx(Pagination, { page: page, pageSize: 10, total: sorted.length, onPage: setPage }), _jsx(VehicleFormModal, { open: formOpen, initial: editing, onClose: () => setFormOpen(false) }), detail ? _jsx(VehicleDetail, { vehicle: detail, onClose: () => setDetail(null), onEdit: (v) => { setDetail(null); setEditing(v); setFormOpen(true); } }) : null, _jsx(ConfirmDialog, { open: !!archiveTarget, title: (archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.archived) ? 'Restore vehicle?' : 'Archive vehicle?', message: (archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.archived) ? `${archiveTarget.registrationNumber} will become available again.` : `${archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.registrationNumber} will be archived and hidden from bookings. History is preserved.`, confirmLabel: (archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.archived) ? 'Restore' : 'Archive', danger: !(archiveTarget === null || archiveTarget === void 0 ? void 0 : archiveTarget.archived), busy: archiveMut.isPending, onCancel: () => setArchiveTarget(null), onConfirm: () => archiveTarget && archiveMut.mutate(archiveTarget) })] }));
}
