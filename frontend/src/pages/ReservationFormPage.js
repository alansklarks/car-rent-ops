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
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useToast } from '../store/AppStore';
import { EmptyState, ErrorState, Field, PageHeader, Spinner, errorMessage } from '../components/ui';
import { fmtDateTime, fmtMoney, fromDateTimeInputValue, humanize, numOrNull, toDateTimeInputValue } from '../utils/format';
function offsetInput(days) {
    const d = new Date(Date.now() + days * 86400000);
    d.setMinutes(0, 0, 0);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export default function ReservationFormPage() {
    var _a, _b;
    const { id } = useParams();
    const editing = !!id;
    const navigate = useNavigate();
    const toast = useToast();
    const qc = useQueryClient();
    const customersQ = useQuery({ queryKey: ['customers'], queryFn: () => api.get('/api/customers') });
    const vehiclesQ = useQuery({ queryKey: ['vehicles'], queryFn: () => api.get('/api/vehicles') });
    const servicesQ = useQuery({ queryKey: ['services-active'], queryFn: () => api.get('/api/maintenance/services/active') });
    const existingQ = useQuery({
        queryKey: ['reservation', id],
        queryFn: () => api.get(`/api/reservations/${id}`),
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
    const [serviceQtys, setServiceQtys] = useState({});
    const [error, setError] = useState('');
    const [quote, setQuote] = useState(null);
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
            const qtys = {};
            (r.services || []).forEach((s) => { qtys[s.serviceId] = s.quantity; });
            setServiceQtys(qtys);
        }
    }, [existingQ.data]);
    const selectedVehicle = useMemo(() => (vehiclesQ.data || []).find((v) => String(v.id) === vehicleId), [vehiclesQ.data, vehicleId]);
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
    const validate = () => {
        if (!customerId)
            return 'Select a customer.';
        if (!vehicleId)
            return 'Select a vehicle.';
        if (!pickupAt || !returnAt)
            return 'Select pickup and return date/time.';
        if (new Date(returnAt) <= new Date(pickupAt))
            return 'Return must be after pickup.';
        return null;
    };
    const fetchQuote = () => __awaiter(this, void 0, void 0, function* () {
        const v = validate();
        if (v) {
            setError(v);
            return;
        }
        setError('');
        setQuoteBusy(true);
        try {
            const q = yield api.post('/api/reservations/quote', buildBody());
            setQuote(q);
        }
        catch (e) {
            setError(errorMessage(e));
        }
        finally {
            setQuoteBusy(false);
        }
    });
    const saveMut = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
            const body = buildBody();
            return editing
                ? api.put(`/api/reservations/${id}`, body)
                : api.post('/api/reservations', body);
        }),
        onSuccess: (r) => {
            toast(editing ? 'Reservation updated.' : `Reservation ${r.code} created.`, 'success');
            qc.invalidateQueries({ queryKey: ['reservations'] });
            qc.invalidateQueries({ queryKey: ['vehicles'] });
            qc.invalidateQueries({ queryKey: ['dashboard'] });
            navigate('/reservations');
        },
        onError: (e) => setError(errorMessage(e)),
    });
    const submit = (e) => {
        e.preventDefault();
        const v = validate();
        if (v) {
            setError(v);
            return;
        }
        setError('');
        saveMut.mutate();
    };
    if (editing && existingQ.isLoading)
        return _jsx(Spinner, {});
    if (editing && existingQ.isError)
        return _jsx(ErrorState, { message: errorMessage(existingQ.error), onRetry: () => existingQ.refetch() });
    const bookableVehicles = (vehiclesQ.data || []).filter((v) => !v.archived && v.status !== 'INACTIVE' && v.status !== 'OUT_OF_SERVICE');
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: editing ? `Edit reservation ${((_a = existingQ.data) === null || _a === void 0 ? void 0 : _a.code) || ''}` : 'New reservation', subtitle: "All prices are calculated by the backend \u2014 this form only collects inputs.", actions: _jsx(Link, { className: "btn-secondary", to: "/reservations", children: "Back to reservations" }) }), _jsxs("form", { onSubmit: submit, className: "card p-4 grid lg:grid-cols-3 gap-4", children: [_jsxs("div", { className: "lg:col-span-2 grid sm:grid-cols-2 gap-3", children: [_jsx(Field, { label: "Customer *", children: _jsxs("select", { className: "select", value: customerId, onChange: (e) => setCustomerId(e.target.value), required: true, children: [_jsx("option", { value: "", children: "Select customer\u2026" }), (customersQ.data || []).map((c) => (_jsxs("option", { value: c.id, children: [c.lastName, ", ", c.firstName, c.drivingLicenseNumber ? '' : ' (no license!)'] }, c.id)))] }) }), _jsx(Field, { label: "Vehicle *", children: _jsxs("select", { className: "select", value: vehicleId, onChange: (e) => { setVehicleId(e.target.value); setQuote(null); }, required: true, children: [_jsx("option", { value: "", children: "Select vehicle\u2026" }), bookableVehicles.map((v) => (_jsxs("option", { value: v.id, children: [v.manufacturer, " ", v.model, " \u00B7 ", v.registrationNumber, " \u00B7 ", fmtMoney(v.dailyRentalPrice), "/day (", humanize(v.status), ")"] }, v.id)))] }) }), _jsx(Field, { label: "Pickup date & time *", children: _jsx("input", { className: "input", type: "datetime-local", value: pickupAt, onChange: (e) => setPickupAt(e.target.value), required: true }) }), _jsx(Field, { label: "Return date & time *", children: _jsx("input", { className: "input", type: "datetime-local", value: returnAt, onChange: (e) => setReturnAt(e.target.value), required: true }) }), _jsx(Field, { label: "Pickup location", children: _jsx("input", { className: "input", value: pickupLocation, onChange: (e) => setPickupLocation(e.target.value) }) }), _jsx(Field, { label: "Return location", children: _jsx("input", { className: "input", value: returnLocation, onChange: (e) => setReturnLocation(e.target.value) }) }), _jsx(Field, { label: "Discount amount", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: discountAmount, onChange: (e) => setDiscountAmount(e.target.value) }) }), _jsx(Field, { label: "Discount %", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", max: "100", value: discountPercent, onChange: (e) => setDiscountPercent(e.target.value) }) }), _jsx(Field, { label: "Tax rate %", hint: "Blank = business default.", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: taxRatePercent, onChange: (e) => setTaxRatePercent(e.target.value) }) }), _jsx(Field, { label: "Weekend surcharge %", hint: "Blank = business default.", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: weekendSurchargePercent, onChange: (e) => setWeekendSurchargePercent(e.target.value) }) }), _jsx(Field, { label: "Custom daily price", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: customDailyPrice, onChange: (e) => setCustomDailyPrice(e.target.value) }) }), _jsx(Field, { label: "Deposit override", hint: "Blank = % of rental (business default).", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: depositOverride, onChange: (e) => setDepositOverride(e.target.value) }) }), _jsxs("div", { className: "sm:col-span-2", children: [_jsx("p", { className: "label", children: "Additional services" }), servicesQ.isLoading ? _jsx(Spinner, { label: "Loading services\u2026" }) : (servicesQ.data || []).length === 0 ? (_jsx("p", { className: "text-sm text-slate-400", children: "No active services. Managers can add them under Maintenance \u2192 Services catalog." })) : (_jsx("div", { className: "grid sm:grid-cols-2 gap-2", children: (servicesQ.data || []).map((s) => (_jsxs("label", { className: "flex items-center gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-700 text-sm", children: [_jsx("input", { type: "checkbox", checked: (serviceQtys[s.id] || 0) > 0, onChange: (e) => setServiceQtys((q) => (Object.assign(Object.assign({}, q), { [s.id]: e.target.checked ? 1 : 0 }))) }), _jsxs("span", { className: "flex-1", children: [s.name, " \u00B7 ", fmtMoney(s.price)] }), (serviceQtys[s.id] || 0) > 0 ? (_jsx("input", { className: "input !w-16", type: "number", min: "1", value: serviceQtys[s.id], onChange: (e) => setServiceQtys((q) => (Object.assign(Object.assign({}, q), { [s.id]: Number(e.target.value) || 1 }))), "aria-label": `Quantity for ${s.name}` })) : null] }, s.id))) }))] }), _jsx("div", { className: "sm:col-span-2", children: _jsx(Field, { label: "Notes", children: _jsx("textarea", { className: "input", rows: 2, value: notes, onChange: (e) => setNotes(e.target.value) }) }) })] }), _jsx("div", { className: "lg:col-span-1", children: _jsxs("div", { className: "rounded-lg border border-slate-200 p-3 dark:border-slate-700 sticky top-20", children: [_jsx("h3", { className: "text-sm font-semibold mb-2", children: "Price quote" }), selectedVehicle ? (_jsxs("p", { className: "text-xs text-slate-500 dark:text-slate-400 mb-2", children: [selectedVehicle.manufacturer, " ", selectedVehicle.model, ": ", fmtMoney(selectedVehicle.dailyRentalPrice), "/day", selectedVehicle.weeklyRentalPrice ? ` · ${fmtMoney(selectedVehicle.weeklyRentalPrice)}/week` : '', selectedVehicle.monthlyRentalPrice ? ` · ${fmtMoney(selectedVehicle.monthlyRentalPrice)}/month` : ''] })) : _jsx("p", { className: "text-xs text-slate-400 mb-2", children: "Select a vehicle to see its rates." }), pickupAt && returnAt ? _jsxs("p", { className: "text-xs text-slate-400 mb-2", children: [fmtDateTime(fromDateTimeInputValue(pickupAt)), " \u2192 ", fmtDateTime(fromDateTimeInputValue(returnAt))] }) : null, _jsx("button", { type: "button", className: "btn-secondary w-full justify-center mb-2", onClick: fetchQuote, disabled: quoteBusy, children: quoteBusy ? 'Calculating…' : 'Calculate quote' }), quote ? (_jsxs("dl", { className: "text-sm space-y-1", children: [_jsxs("div", { className: "flex justify-between", children: [_jsx("dt", { className: "text-slate-500", children: "Billable days" }), _jsx("dd", { children: quote.billableDays })] }), _jsxs("div", { className: "flex justify-between", children: [_jsx("dt", { className: "text-slate-500", children: "Rental amount" }), _jsx("dd", { children: fmtMoney(quote.rentalAmount) })] }), _jsxs("div", { className: "flex justify-between", children: [_jsx("dt", { className: "text-slate-500", children: "Discount" }), _jsxs("dd", { children: ["\u2212", fmtMoney(quote.discountAmount)] })] }), _jsxs("div", { className: "flex justify-between", children: [_jsx("dt", { className: "text-slate-500", children: "Services" }), _jsx("dd", { children: fmtMoney(quote.servicesTotal) })] }), _jsxs("div", { className: "flex justify-between", children: [_jsx("dt", { className: "text-slate-500", children: "Tax" }), _jsx("dd", { children: fmtMoney(quote.taxAmount) })] }), _jsxs("div", { className: "flex justify-between font-semibold border-t border-slate-200 pt-1 dark:border-slate-700", children: [_jsx("dt", { children: "Total" }), _jsx("dd", { children: fmtMoney(quote.totalAmount) })] }), _jsxs("div", { className: "flex justify-between text-slate-500", children: [_jsx("dt", { children: "Deposit required" }), _jsx("dd", { children: fmtMoney(quote.depositAmount) })] })] })) : _jsx("p", { className: "text-xs text-slate-400", children: "The authoritative quote is calculated by the backend when you save (and by \u201CCalculate quote\u201D)." })] }) }), error ? _jsx("p", { className: "lg:col-span-3 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "lg:col-span-3 flex justify-end gap-2", children: [_jsx(Link, { className: "btn-secondary", to: "/reservations", children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: saveMut.isPending, children: saveMut.isPending ? 'Saving…' : editing ? 'Save reservation' : 'Create reservation' })] })] }), !((_b = customersQ.data) === null || _b === void 0 ? void 0 : _b.length) && !customersQ.isLoading ? _jsx("div", { className: "mt-3", children: _jsx(EmptyState, { title: "No customers yet", hint: "Add a customer first \u2014 reservations need a customer with a valid driving license." }) }) : null] }));
}
