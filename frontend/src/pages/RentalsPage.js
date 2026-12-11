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
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, download, upload } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import { EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, Spinner, StatusBadge, errorMessage, usePagination, } from '../components/ui';
import { RENTAL_STATUSES } from '../types/api';
import { fmtDateTime, fmtMoney, fromDateTimeInputValue, humanize, numOrNull, toDateTimeInputValue } from '../utils/format';
import { PaymentFormModal } from './PaymentsPage';
function isOverdue(r) {
    return r.status === 'ACTIVE' && new Date(r.plannedReturnAt) < new Date();
}
export function RentalSummary({ r }) {
    var _a, _b, _c, _d;
    const row = (k, v) => (_jsxs("div", { className: "flex justify-between gap-3", children: [_jsx("dt", { className: "text-slate-500", children: k }), _jsx("dd", { className: "text-right", children: v })] }));
    return (_jsxs("div", { className: "grid sm:grid-cols-2 gap-x-8 gap-y-4", children: [_jsxs("dl", { className: "text-sm space-y-1.5", children: [_jsx("p", { className: "label", children: "Rental" }), row('Code', r.code), row('Status', _jsx(StatusBadge, { status: r.status })), row('Customer', r.customerName), row('Vehicle', r.vehicleLabel), row('Start', fmtDateTime(r.startAt)), row('Planned return', fmtDateTime(r.plannedReturnAt)), row('Actual return', fmtDateTime(r.actualReturnAt)), row('Start mileage / fuel', `${(_a = r.startMileage) !== null && _a !== void 0 ? _a : '—'} km · ${(_b = r.startFuelLevelPercent) !== null && _b !== void 0 ? _b : '—'}%`), row('Return mileage / fuel', `${(_c = r.returnMileage) !== null && _c !== void 0 ? _c : '—'} km · ${(_d = r.returnFuelLevelPercent) !== null && _d !== void 0 ? _d : '—'}%`), r.pickupCondition ? row('Pickup condition', r.pickupCondition) : null, r.returnCondition ? row('Return condition', r.returnCondition) : null] }), _jsxs("dl", { className: "text-sm space-y-1.5", children: [_jsx("p", { className: "label", children: "Charges (backend-calculated)" }), row('Base amount', fmtMoney(r.baseAmount)), row('Services', fmtMoney(r.servicesTotal)), row('Late fee', fmtMoney(r.lateFee)), row('Mileage fee', fmtMoney(r.mileageFee)), row('Fuel fee', fmtMoney(r.fuelFee)), row('Damage fee', fmtMoney(r.damageFee)), row('Additional fee', fmtMoney(r.additionalFee)), row('Discount', `−${fmtMoney(r.discountAmount)}`), row('Tax', fmtMoney(r.taxAmount)), _jsx("div", { className: "flex justify-between gap-3 font-semibold border-t border-slate-200 pt-1 dark:border-slate-700", children: row('Total', fmtMoney(r.totalAmount)) }), row('Paid', fmtMoney(r.amountPaid)), row('Deposit (held / applied)', `${fmtMoney(r.depositAmount)} / ${fmtMoney(r.depositApplied)}`), row('Outstanding', fmtMoney(r.outstandingBalance)), (r.damages || []).length ? row('Damages', r.damages.map((d) => `${d.description} (${fmtMoney(d.cost)})`).join(', ')) : null] })] }));
}
function RentalDetail({ rental, onClose }) {
    const toast = useToast();
    const qc = useQueryClient();
    const { user } = useAuth();
    const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE']);
    const [extendAt, setExtendAt] = useState(toDateTimeInputValue(rental.plannedReturnAt));
    const [showComplete, setShowComplete] = useState(false);
    const [showPayment, setShowPayment] = useState(false);
    const [photoBusy, setPhotoBusy] = useState(false);
    const [error, setError] = useState('');
    // Complete-rental form state
    const [actualReturnAt, setActualReturnAt] = useState(toDateTimeInputValue(new Date().toISOString()));
    const [returnMileage, setReturnMileage] = useState('');
    const [returnFuel, setReturnFuel] = useState('');
    const [returnCondition, setReturnCondition] = useState('');
    const [damages, setDamages] = useState([]);
    const [additionalFee, setAdditionalFee] = useState('');
    const [depositApplied, setDepositApplied] = useState('');
    const [lateFeePerDay, setLateFeePerDay] = useState('');
    const [mileageFeePerKm, setMileageFeePerKm] = useState('');
    const [includedMileageKm, setIncludedMileageKm] = useState('');
    const [fuelPricePerPercent, setFuelPricePerPercent] = useState('');
    // Inspection form state
    const [inspMileage, setInspMileage] = useState('');
    const [inspFuel, setInspFuel] = useState('');
    const [inspNotes, setInspNotes] = useState('');
    const invalidate = () => {
        qc.invalidateQueries({ queryKey: ['rentals'] });
        qc.invalidateQueries({ queryKey: ['vehicles'] });
        qc.invalidateQueries({ queryKey: ['dashboard'] });
        qc.invalidateQueries({ queryKey: ['payments'] });
    };
    const paymentsQ = useQuery({
        queryKey: ['rental-payments', rental.id],
        queryFn: () => api.get(`/api/payments/by-rental/${rental.id}`),
    });
    const extendMut = useMutation({
        mutationFn: () => api.post(`/api/rentals/${rental.id}/extend`, { newPlannedReturnAt: fromDateTimeInputValue(extendAt) }),
        onSuccess: () => { toast('Rental extended; charges recalculated.', 'success'); invalidate(); onClose(); },
        onError: (e) => setError(errorMessage(e)),
    });
    const completeMut = useMutation({
        mutationFn: () => api.post(`/api/rentals/${rental.id}/complete`, {
            actualReturnAt: fromDateTimeInputValue(actualReturnAt),
            returnMileage: numOrNull(returnMileage),
            returnFuelLevelPercent: numOrNull(returnFuel),
            returnCondition: returnCondition || null,
            returnPhotoPaths: null,
            damages: damages.filter((d) => d.description.trim()).map((d) => { var _a; return ({ description: d.description, cost: (_a = numOrNull(d.cost)) !== null && _a !== void 0 ? _a : 0 }); }),
            additionalFee: numOrNull(additionalFee),
            depositApplied: numOrNull(depositApplied),
            lateFeePerDay: numOrNull(lateFeePerDay),
            mileageFeePerKm: numOrNull(mileageFeePerKm),
            includedMileageKm: numOrNull(includedMileageKm),
            fuelPricePerPercent: numOrNull(fuelPricePerPercent),
        }),
        onSuccess: () => { toast('Rental completed. Invoice generated.', 'success'); invalidate(); onClose(); },
        onError: (e) => setError(errorMessage(e)),
    });
    const inspectionMut = useMutation({
        mutationFn: (type) => api.post(`/api/rentals/${rental.id}/inspections/${type}`, {
            mileage: numOrNull(inspMileage), fuelLevelPercent: numOrNull(inspFuel), conditionNotes: inspNotes || null, photoPaths: null, damages: null,
        }),
        onSuccess: () => { toast('Inspection recorded.', 'success'); setInspNotes(''); setInspMileage(''); setInspFuel(''); invalidate(); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const uploadPhoto = (file, kind) => __awaiter(this, void 0, void 0, function* () {
        setPhotoBusy(true);
        try {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('kind', kind);
            yield upload(`/api/rentals/${rental.id}/photos`, fd);
            toast('Photo uploaded.', 'success');
        }
        catch (e) {
            toast(errorMessage(e), 'error');
        }
        finally {
            setPhotoBusy(false);
        }
    });
    const dl = (path, name) => download(path, name).catch((e) => toast(errorMessage(e), 'error'));
    return (_jsxs(Modal, { open: true, wide: true, title: `Rental ${rental.code}${isOverdue(rental) ? ' — OVERDUE' : ''}`, onClose: onClose, children: [_jsx(RentalSummary, { r: rental }), _jsxs("div", { className: "flex flex-wrap gap-2 mt-4", children: [_jsx("button", { className: "btn-secondary", onClick: () => dl(`/api/rentals/${rental.id}/invoice`, `invoice-${rental.code}.pdf`), children: "Invoice PDF" }), _jsx("button", { className: "btn-secondary", onClick: () => dl(`/api/rentals/${rental.id}/agreement`, `agreement-${rental.code}.pdf`), children: "Rental agreement PDF" }), canEdit ? _jsx("button", { className: "btn-secondary", onClick: () => setShowPayment(true), children: "Record payment" }) : null, rental.status === 'ACTIVE' && canEdit ? _jsx("button", { className: "btn-primary", onClick: () => setShowComplete(true), children: "Complete rental (return)" }) : null] }), _jsxs("div", { className: "mt-4", children: [_jsx("p", { className: "label", children: "Payments on this rental" }), paymentsQ.isLoading ? _jsx(Spinner, { label: "Loading payments\u2026" }) : (paymentsQ.data || []).length === 0 ? (_jsx("p", { className: "text-sm text-slate-400", children: "No payments recorded yet." })) : (_jsx("ul", { className: "text-sm space-y-1", children: (paymentsQ.data || []).map((p) => (_jsxs("li", { className: "flex justify-between gap-2", children: [_jsxs("span", { children: [humanize(p.type), " \u00B7 ", humanize(p.method), p.reference ? ` · ${p.reference}` : ''] }), _jsxs("span", { children: [fmtDateTime(p.paidAt), " \u00B7 ", fmtMoney(p.amount)] })] }, p.id))) }))] }), rental.status === 'ACTIVE' && canEdit ? (_jsxs(_Fragment, { children: [_jsxs("form", { className: "mt-4 flex flex-wrap items-end gap-2", onSubmit: (e) => { e.preventDefault(); extendMut.mutate(); }, children: [_jsx(Field, { label: "Extend planned return to", children: _jsx("input", { className: "input", type: "datetime-local", value: extendAt, onChange: (e) => setExtendAt(e.target.value), required: true }) }), _jsx("button", { className: "btn-secondary", disabled: extendMut.isPending, children: extendMut.isPending ? 'Extending…' : 'Extend rental' })] }), _jsxs("div", { className: "mt-4 border-t border-slate-200 pt-3 dark:border-slate-700", children: [_jsx("p", { className: "label", children: "Record inspection" }), _jsxs("div", { className: "flex flex-wrap items-end gap-2", children: [_jsx(Field, { label: "Mileage", children: _jsx("input", { className: "input !w-32", type: "number", min: "0", value: inspMileage, onChange: (e) => setInspMileage(e.target.value) }) }), _jsx(Field, { label: "Fuel %", children: _jsx("input", { className: "input !w-24", type: "number", min: "0", max: "100", value: inspFuel, onChange: (e) => setInspFuel(e.target.value) }) }), _jsx(Field, { label: "Condition notes", children: _jsx("input", { className: "input !w-52", value: inspNotes, onChange: (e) => setInspNotes(e.target.value) }) }), _jsx("button", { className: "btn-secondary", disabled: inspectionMut.isPending, onClick: () => inspectionMut.mutate('PICKUP'), children: "Pickup check" }), _jsx("button", { className: "btn-secondary", disabled: inspectionMut.isPending, onClick: () => inspectionMut.mutate('RETURN'), children: "Return check" }), _jsxs("label", { className: "btn-secondary cursor-pointer", children: [photoBusy ? 'Uploading…' : 'Upload photo', _jsx("input", { type: "file", className: "hidden", accept: ".pdf,.jpg,.jpeg,.png,.webp", disabled: photoBusy, onChange: (e) => { var _a; const f = (_a = e.target.files) === null || _a === void 0 ? void 0 : _a[0]; e.target.value = ''; if (f)
                                                    uploadPhoto(f, 'PICKUP'); } })] })] }), _jsx("p", { className: "text-xs text-slate-400 mt-1", children: "Condition photos are stored with the rental; invoice/agreement PDFs summarize the recorded inspection data." })] })] })) : null, error ? _jsx("p", { className: "mt-3 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsx(Modal, { open: showComplete, title: `Complete rental ${rental.code}`, onClose: () => setShowComplete(false), wide: true, children: _jsxs("form", { className: "grid sm:grid-cols-2 gap-3", onSubmit: (e) => { e.preventDefault(); setError(''); completeMut.mutate(); }, children: [_jsx(Field, { label: "Actual return *", children: _jsx("input", { className: "input", type: "datetime-local", value: actualReturnAt, onChange: (e) => setActualReturnAt(e.target.value), required: true }) }), _jsx(Field, { label: "Return mileage (km)", children: _jsx("input", { className: "input", type: "number", min: "0", value: returnMileage, onChange: (e) => setReturnMileage(e.target.value) }) }), _jsx(Field, { label: "Return fuel level %", children: _jsx("input", { className: "input", type: "number", min: "0", max: "100", value: returnFuel, onChange: (e) => setReturnFuel(e.target.value) }) }), _jsx(Field, { label: "Return condition", children: _jsx("input", { className: "input", value: returnCondition, onChange: (e) => setReturnCondition(e.target.value) }) }), _jsx(Field, { label: "Additional fee", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: additionalFee, onChange: (e) => setAdditionalFee(e.target.value) }) }), _jsx(Field, { label: `Deposit applied (max ${fmtMoney(rental.depositAmount)})`, children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", max: rental.depositAmount, value: depositApplied, onChange: (e) => setDepositApplied(e.target.value) }) }), _jsx(Field, { label: "Late fee / day (override)", hint: "Blank = % of daily rate (business default).", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: lateFeePerDay, onChange: (e) => setLateFeePerDay(e.target.value) }) }), _jsx(Field, { label: "Mileage fee / km (override)", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: mileageFeePerKm, onChange: (e) => setMileageFeePerKm(e.target.value) }) }), _jsx(Field, { label: "Included mileage (km, override)", hint: "Blank = per-day allowance (business default).", children: _jsx("input", { className: "input", type: "number", min: "0", value: includedMileageKm, onChange: (e) => setIncludedMileageKm(e.target.value) }) }), _jsx(Field, { label: "Fuel price / % (override)", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: fuelPricePerPercent, onChange: (e) => setFuelPricePerPercent(e.target.value) }) }), _jsxs("div", { className: "sm:col-span-2", children: [_jsx("p", { className: "label", children: "New damages" }), damages.map((d, i) => (_jsxs("div", { className: "flex gap-2 mb-2", children: [_jsx("input", { className: "input flex-1", placeholder: "Damage description", value: d.description, onChange: (e) => setDamages((ds) => ds.map((x, j) => (j === i ? Object.assign(Object.assign({}, x), { description: e.target.value }) : x))) }), _jsx("input", { className: "input !w-32", type: "number", step: "0.01", min: "0", placeholder: "Cost", value: d.cost, onChange: (e) => setDamages((ds) => ds.map((x, j) => (j === i ? Object.assign(Object.assign({}, x), { cost: e.target.value }) : x))) }), _jsx("button", { type: "button", className: "btn-ghost", onClick: () => setDamages((ds) => ds.filter((_, j) => j !== i)), "aria-label": "Remove damage", children: "\u2715" })] }, i))), _jsx("button", { type: "button", className: "btn-secondary btn-sm", onClick: () => setDamages((ds) => [...ds, { description: '', cost: '' }]), children: "Add damage line" })] }), error ? _jsx("p", { className: "sm:col-span-2 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "sm:col-span-2 flex justify-end gap-2", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: () => setShowComplete(false), children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: completeMut.isPending, children: completeMut.isPending ? 'Completing…' : 'Complete rental & generate invoice' })] })] }) }), _jsx(PaymentFormModal, { open: showPayment, presetRentalId: rental.id, presetCustomerId: rental.customerId, onClose: () => setShowPayment(false) })] }));
}
export default function RentalsPage() {
    const { user } = useAuth();
    const canEdit = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE']);
    const [params, setParams] = useSearchParams();
    const [detail, setDetail] = useState(null);
    const status = params.get('status') || '';
    const overdueOnly = params.get('overdue') === '1';
    const rentalsQ = useQuery({
        queryKey: ['rentals', status, overdueOnly],
        queryFn: () => {
            if (overdueOnly)
                return api.get('/api/rentals/overdue');
            if (status === 'ACTIVE')
                return api.get('/api/rentals/active');
            return api.get(`/api/rentals${status ? `?status=${status}` : ''}`);
        },
        placeholderData: keepPreviousData,
    });
    const items = rentalsQ.data || [];
    const { page, setPage, pageItems } = usePagination(items, 10);
    const setFilter = (s, od) => {
        setParams((p) => {
            const n = new URLSearchParams(p);
            if (s)
                n.set('status', s);
            else
                n.delete('status');
            if (od)
                n.set('overdue', '1');
            else
                n.delete('overdue');
            return n;
        }, { replace: true });
    };
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Rentals", subtitle: "Active contracts, returns, extensions and invoices", actions: canEdit ? _jsx(Link, { className: "btn-primary", to: "/rentals/new", children: "Start new rental" }) : undefined }), _jsx("div", { className: "card p-3 mb-4 flex flex-wrap gap-2 items-end", children: _jsxs("div", { children: [_jsx("label", { className: "label", children: "Status" }), _jsxs("select", { className: "select", value: overdueOnly ? 'OVERDUE' : status, onChange: (e) => { if (e.target.value === 'OVERDUE')
                                setFilter('', true);
                            else
                                setFilter(e.target.value, false); }, children: [_jsx("option", { value: "", children: "All rentals" }), _jsx("option", { value: "ACTIVE", children: "Active" }), _jsx("option", { value: "OVERDUE", children: "Overdue only" }), RENTAL_STATUSES.filter((s) => s !== 'ACTIVE').map((s) => _jsx("option", { value: s, children: humanize(s) }, s))] })] }) }), rentalsQ.isLoading ? _jsx(Spinner, {}) : rentalsQ.isError ? _jsx(ErrorState, { message: errorMessage(rentalsQ.error), onRetry: () => rentalsQ.refetch() }) : items.length === 0 ? (_jsx("div", { className: "card", children: _jsx(EmptyState, { title: "No rentals found" }) })) : (_jsx("div", { className: "card overflow-x-auto", children: _jsxs("table", { className: "w-full min-w-[860px]", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-slate-200 dark:border-slate-700", children: [_jsx("th", { className: "th", children: "Code" }), _jsx("th", { className: "th", children: "Customer" }), _jsx("th", { className: "th", children: "Vehicle" }), _jsx("th", { className: "th", children: "Start" }), _jsx("th", { className: "th", children: "Planned return" }), _jsx("th", { className: "th text-right", children: "Total" }), _jsx("th", { className: "th text-right", children: "Paid" }), _jsx("th", { className: "th text-right", children: "Outstanding" }), _jsx("th", { className: "th", children: "Status" }), _jsx("th", { className: "th text-right", children: "Actions" })] }) }), _jsx("tbody", { children: pageItems.map((r) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50", children: [_jsx("td", { className: "td font-medium", children: r.code }), _jsx("td", { className: "td", children: r.customerName }), _jsx("td", { className: "td", children: r.vehicleLabel }), _jsx("td", { className: "td whitespace-nowrap", children: fmtDateTime(r.startAt) }), _jsxs("td", { className: `td whitespace-nowrap ${isOverdue(r) ? 'text-red-600 dark:text-red-400 font-medium' : ''}`, children: [fmtDateTime(r.plannedReturnAt), isOverdue(r) ? ' · OVERDUE' : ''] }), _jsx("td", { className: "td text-right", children: fmtMoney(r.totalAmount) }), _jsx("td", { className: "td text-right", children: fmtMoney(r.amountPaid) }), _jsx("td", { className: "td text-right", children: fmtMoney(r.outstandingBalance) }), _jsx("td", { className: "td", children: _jsx(StatusBadge, { status: r.status }) }), _jsx("td", { className: "td text-right", children: _jsx("button", { className: "btn-secondary btn-sm", onClick: () => setDetail(r), children: "Details" }) })] }, r.id))) })] }) })), _jsx(Pagination, { page: page, pageSize: 10, total: items.length, onPage: setPage }), detail ? _jsx(RentalDetail, { rental: detail, onClose: () => setDetail(null) }) : null] }));
}
