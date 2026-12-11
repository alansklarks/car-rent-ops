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
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useToast } from '../store/AppStore';
import { ErrorState, Field, PageHeader, Spinner, errorMessage } from '../components/ui';
import { fmtMoney, fromDateTimeInputValue, humanize, numOrNull, toDateTimeInputValue } from '../utils/format';
function nowPlus(days) {
    const d = new Date(Date.now() + days * 86400000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export default function RentalFormPage() {
    const navigate = useNavigate();
    const toast = useToast();
    const qc = useQueryClient();
    const [params] = useSearchParams();
    const presetReservationId = params.get('reservationId') || '';
    const customersQ = useQuery({ queryKey: ['customers'], queryFn: () => api.get('/api/customers') });
    const vehiclesQ = useQuery({ queryKey: ['vehicles'], queryFn: () => api.get('/api/vehicles') });
    const servicesQ = useQuery({ queryKey: ['services-active'], queryFn: () => api.get('/api/maintenance/services/active') });
    const reservationsQ = useQuery({ queryKey: ['reservations'], queryFn: () => api.get('/api/reservations') });
    const presetQ = useQuery({
        queryKey: ['reservation', presetReservationId],
        queryFn: () => api.get(`/api/reservations/${presetReservationId}`),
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
    const [serviceQtys, setServiceQtys] = useState({});
    const [error, setError] = useState('');
    const fromReservation = !!reservationId;
    useEffect(() => {
        if (presetQ.data && !editingLocked) {
            const r = presetQ.data;
            setCustomerId(String(r.customerId));
            setVehicleId(String(r.vehicleId));
            setStartAt(toDateTimeInputValue(r.pickupAt));
            setPlannedReturnAt(toDateTimeInputValue(r.returnAt));
            const qtys = {};
            (r.services || []).forEach((s) => { qtys[s.serviceId] = s.quantity; });
            setServiceQtys(qtys);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [presetQ.data]);
    const editingLocked = false;
    const startableReservations = useMemo(() => (reservationsQ.data || []).filter((r) => r.status === 'PENDING' || r.status === 'CONFIRMED'), [reservationsQ.data]);
    const pickReservation = (id) => {
        setReservationId(id);
        if (id)
            navigate(`/rentals/new?reservationId=${id}`, { replace: true });
        else
            navigate('/rentals/new', { replace: true });
    };
    const selectedCustomer = useMemo(() => (customersQ.data || []).find((c) => String(c.id) === customerId), [customersQ.data, customerId]);
    const licenseWarning = selectedCustomer && !selectedCustomer.drivingLicenseNumber
        ? 'This customer has no driving license on file — the backend will reject the rental until one is added.'
        : (selectedCustomer === null || selectedCustomer === void 0 ? void 0 : selectedCustomer.drivingLicenseExpirationDate) && new Date(selectedCustomer.drivingLicenseExpirationDate) < new Date()
            ? 'This customer’s driving license is expired — the backend will reject the rental.'
            : '';
    const saveMut = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
            return api.post('/api/rentals', {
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
            });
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
    const submit = (e) => {
        e.preventDefault();
        if (!customerId) {
            setError('Select a customer.');
            return;
        }
        if (!vehicleId) {
            setError('Select a vehicle.');
            return;
        }
        if (!plannedReturnAt) {
            setError('Select the planned return date/time.');
            return;
        }
        if (!fromReservation && !startAt) {
            setError('Select the rental start date/time.');
            return;
        }
        setError('');
        saveMut.mutate();
    };
    if (presetReservationId && presetQ.isLoading)
        return _jsx(Spinner, { label: "Loading reservation\u2026" });
    if (presetReservationId && presetQ.isError)
        return _jsx(ErrorState, { message: errorMessage(presetQ.error) });
    const bookableVehicles = (vehiclesQ.data || []).filter((v) => !v.archived && v.status !== 'INACTIVE' && v.status !== 'OUT_OF_SERVICE' && v.status !== 'UNDER_MAINTENANCE');
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Start rental", subtitle: "Convert a confirmed reservation or create a walk-in rental. License, vehicle status and double-booking are verified by the backend.", actions: _jsx(Link, { className: "btn-secondary", to: "/rentals", children: "Back to rentals" }) }), _jsxs("form", { onSubmit: submit, className: "card p-4 grid sm:grid-cols-2 gap-3 max-w-4xl", children: [_jsx("div", { className: "sm:col-span-2", children: _jsx(Field, { label: "Start from reservation (optional)", hint: "Choosing a reservation fixes customer, vehicle, start time and pre-agreed pricing; you only set the planned return and handover details.", children: _jsxs("select", { className: "select", value: reservationId, onChange: (e) => pickReservation(e.target.value), children: [_jsx("option", { value: "", children: "Walk-in rental (no reservation)" }), startableReservations.map((r) => (_jsxs("option", { value: r.id, children: [r.code, " \u00B7 ", r.customerName, " \u00B7 ", r.vehicleLabel, " \u00B7 ", humanize(r.status), " \u00B7 total ", fmtMoney(r.totalAmount)] }, r.id)))] }) }) }), _jsx(Field, { label: "Customer *", children: _jsxs("select", { className: "select", value: customerId, disabled: fromReservation, onChange: (e) => setCustomerId(e.target.value), required: true, children: [_jsx("option", { value: "", children: "Select customer\u2026" }), (customersQ.data || []).map((c) => _jsxs("option", { value: c.id, children: [c.lastName, ", ", c.firstName, c.drivingLicenseNumber ? '' : ' (no license!)'] }, c.id))] }) }), _jsx(Field, { label: "Vehicle *", children: _jsxs("select", { className: "select", value: vehicleId, disabled: fromReservation, onChange: (e) => setVehicleId(e.target.value), required: true, children: [_jsx("option", { value: "", children: "Select vehicle\u2026" }), bookableVehicles.map((v) => (_jsxs("option", { value: v.id, children: [v.manufacturer, " ", v.model, " \u00B7 ", v.registrationNumber, " \u00B7 ", fmtMoney(v.dailyRentalPrice), "/day (", humanize(v.status), ")"] }, v.id)))] }) }), licenseWarning ? _jsx("p", { className: "sm:col-span-2 text-sm text-amber-700 dark:text-amber-300", role: "alert", children: licenseWarning }) : null, _jsx(Field, { label: "Start (handover) date & time", children: _jsx("input", { className: "input", type: "datetime-local", value: startAt, disabled: fromReservation, onChange: (e) => setStartAt(e.target.value) }) }), _jsx(Field, { label: "Planned return *", children: _jsx("input", { className: "input", type: "datetime-local", value: plannedReturnAt, onChange: (e) => setPlannedReturnAt(e.target.value), required: true }) }), _jsx(Field, { label: "Start mileage (km)", children: _jsx("input", { className: "input", type: "number", min: "0", value: startMileage, onChange: (e) => setStartMileage(e.target.value) }) }), _jsx(Field, { label: "Fuel level %", children: _jsx("input", { className: "input", type: "number", min: "0", max: "100", value: startFuel, onChange: (e) => setStartFuel(e.target.value) }) }), _jsx(Field, { label: "Pickup condition", children: _jsx("input", { className: "input", value: pickupCondition, onChange: (e) => setPickupCondition(e.target.value), placeholder: "e.g. clean, no visible damage" }) }), _jsx(Field, { label: "Discount amount", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: discountAmount, onChange: (e) => setDiscountAmount(e.target.value) }) }), _jsx(Field, { label: "Discount %", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", max: "100", value: discountPercent, onChange: (e) => setDiscountPercent(e.target.value) }) }), _jsx(Field, { label: "Tax rate %", hint: "Blank = reservation/default rate.", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: taxRatePercent, onChange: (e) => setTaxRatePercent(e.target.value) }) }), _jsx(Field, { label: "Custom daily price", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: customDailyPrice, onChange: (e) => setCustomDailyPrice(e.target.value) }) }), _jsx(Field, { label: "Deposit override", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0", value: depositOverride, onChange: (e) => setDepositOverride(e.target.value) }) }), _jsx(Field, { label: "Notes", children: _jsx("input", { className: "input", value: notes, onChange: (e) => setNotes(e.target.value) }) }), !fromReservation ? (_jsxs("div", { className: "sm:col-span-2", children: [_jsx("p", { className: "label", children: "Additional services" }), (servicesQ.data || []).length === 0 ? (_jsx("p", { className: "text-sm text-slate-400", children: "No active services configured." })) : (_jsx("div", { className: "grid sm:grid-cols-2 gap-2", children: (servicesQ.data || []).map((s) => (_jsxs("label", { className: "flex items-center gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-700 text-sm", children: [_jsx("input", { type: "checkbox", checked: (serviceQtys[s.id] || 0) > 0, onChange: (e) => setServiceQtys((q) => (Object.assign(Object.assign({}, q), { [s.id]: e.target.checked ? 1 : 0 }))) }), _jsxs("span", { className: "flex-1", children: [s.name, " \u00B7 ", fmtMoney(s.price)] })] }, s.id))) }))] })) : (_jsx("p", { className: "sm:col-span-2 text-sm text-slate-500 dark:text-slate-400", children: "Additional services and pricing come from the reservation when converting it (the backend honours the agreed amounts)." })), error ? _jsx("p", { className: "sm:col-span-2 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "sm:col-span-2 flex justify-end gap-2", children: [_jsx(Link, { className: "btn-secondary", to: "/rentals", children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: saveMut.isPending, children: saveMut.isPending ? 'Starting…' : 'Start rental' })] })] })] }));
}
