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
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, download } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import { EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, Spinner, errorMessage, usePagination } from '../components/ui';
import { PAYMENT_METHODS, PAYMENT_TYPES } from '../types/api';
import { fmtDateTime, fmtMoney, humanize, numOrNull } from '../utils/format';
export function PaymentFormModal({ open, presetRentalId, presetCustomerId, onClose }) {
    const toast = useToast();
    const qc = useQueryClient();
    const [customerId, setCustomerId] = useState('');
    const [rentalId, setRentalId] = useState('');
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState('CASH');
    const [type, setType] = useState('PARTIAL_PAYMENT');
    const [reference, setReference] = useState('');
    const [paidAt, setPaidAt] = useState('');
    const [notes, setNotes] = useState('');
    const [error, setError] = useState('');
    const customersQ = useQuery({ queryKey: ['customers'], queryFn: () => api.get('/api/customers'), enabled: open });
    const rentalsQ = useQuery({ queryKey: ['rentals-payment-picker'], queryFn: () => api.get('/api/rentals'), enabled: open });
    useEffect(() => {
        if (open) {
            setCustomerId(presetCustomerId ? String(presetCustomerId) : '');
            setRentalId(presetRentalId ? String(presetRentalId) : '');
            setAmount('');
            setReference('');
            setPaidAt('');
            setNotes('');
            setMethod('CASH');
            setType('PARTIAL_PAYMENT');
            setError('');
        }
    }, [open, presetRentalId, presetCustomerId]);
    const rentalsForCustomer = (rentalsQ.data || []).filter((r) => !customerId || String(r.customerId) === customerId);
    const saveMut = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
            return api.post('/api/payments', {
                rentalId: rentalId ? Number(rentalId) : null,
                reservationId: null,
                customerId: Number(customerId),
                amount: numOrNull(amount),
                method,
                type,
                reference: reference || null,
                paidAt: paidAt ? `${paidAt.length === 16 ? `${paidAt}:00` : paidAt}` : null,
                notes: notes || null,
            });
        }),
        onSuccess: () => {
            toast('Payment recorded.', 'success');
            qc.invalidateQueries({ queryKey: ['payments'] });
            qc.invalidateQueries({ queryKey: ['rentals'] });
            qc.invalidateQueries({ queryKey: ['dashboard'] });
            qc.invalidateQueries({ queryKey: ['rental-payments'] });
            onClose();
        },
        onError: (e) => setError(errorMessage(e)),
    });
    return (_jsx(Modal, { open: open, title: "Record payment", onClose: onClose, children: _jsxs("form", { className: "grid sm:grid-cols-2 gap-3", onSubmit: (e) => {
                e.preventDefault();
                if (!customerId) {
                    setError('Select a customer.');
                    return;
                }
                if (numOrNull(amount) === null || Number(amount) <= 0) {
                    setError('Enter an amount greater than zero.');
                    return;
                }
                setError('');
                saveMut.mutate();
            }, children: [_jsx(Field, { label: "Customer *", children: _jsxs("select", { className: "select", value: customerId, onChange: (e) => setCustomerId(e.target.value), required: true, children: [_jsx("option", { value: "", children: "Select customer\u2026" }), (customersQ.data || []).map((c) => _jsxs("option", { value: c.id, children: [c.lastName, ", ", c.firstName] }, c.id))] }) }), _jsx(Field, { label: "Rental (optional)", children: _jsxs("select", { className: "select", value: rentalId, onChange: (e) => setRentalId(e.target.value), children: [_jsx("option", { value: "", children: "No rental (standalone payment)" }), rentalsForCustomer.map((r) => (_jsxs("option", { value: r.id, children: [r.code, " \u00B7 ", r.vehicleLabel, " \u00B7 outstanding ", fmtMoney(r.outstandingBalance)] }, r.id)))] }) }), _jsx(Field, { label: "Amount *", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0.01", value: amount, onChange: (e) => setAmount(e.target.value), required: true }) }), _jsx(Field, { label: "Paid at", hint: "Blank = now.", children: _jsx("input", { className: "input", type: "datetime-local", value: paidAt, onChange: (e) => setPaidAt(e.target.value) }) }), _jsx(Field, { label: "Method", children: _jsx("select", { className: "select", value: method, onChange: (e) => setMethod(e.target.value), children: PAYMENT_METHODS.map((m) => _jsx("option", { value: m, children: humanize(m) }, m)) }) }), _jsx(Field, { label: "Type", children: _jsx("select", { className: "select", value: type, onChange: (e) => setType(e.target.value), children: PAYMENT_TYPES.map((t) => _jsx("option", { value: t, children: humanize(t) }, t)) }) }), _jsx(Field, { label: "Reference", children: _jsx("input", { className: "input", value: reference, onChange: (e) => setReference(e.target.value) }) }), _jsx(Field, { label: "Notes", children: _jsx("input", { className: "input", value: notes, onChange: (e) => setNotes(e.target.value) }) }), error ? _jsx("p", { className: "sm:col-span-2 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "sm:col-span-2 flex justify-end gap-2", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: onClose, children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: saveMut.isPending, children: saveMut.isPending ? 'Saving…' : 'Record payment' })] })] }) }));
}
export default function PaymentsPage() {
    const { user } = useAuth();
    const toast = useToast();
    const canRecord = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE', 'ACCOUNTANT']);
    const [formOpen, setFormOpen] = useState(false);
    const [filterCustomer, setFilterCustomer] = useState('');
    const [filterType, setFilterType] = useState('');
    const paymentsQ = useQuery({ queryKey: ['payments'], queryFn: () => api.get('/api/payments'), placeholderData: keepPreviousData });
    const customersQ = useQuery({ queryKey: ['customers'], queryFn: () => api.get('/api/customers') });
    const all = paymentsQ.data || [];
    const filtered = all.filter((p) => (!filterCustomer || String(p.customerId) === filterCustomer) &&
        (!filterType || p.type === filterType));
    const totalReceived = filtered.filter((p) => p.type !== 'REFUND').reduce((s, p) => s + Number(p.amount), 0);
    const { page, setPage, pageItems } = usePagination(filtered, 10);
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Payments", subtitle: "Customer payments, deposits and refunds (receipts are PDF)", actions: canRecord ? _jsx("button", { className: "btn-primary", onClick: () => setFormOpen(true), children: "Record payment" }) : undefined }), _jsxs("div", { className: "card p-3 mb-4 flex flex-wrap gap-2 items-end", children: [_jsx(Field, { label: "Customer", children: _jsxs("select", { className: "select", value: filterCustomer, onChange: (e) => setFilterCustomer(e.target.value), children: [_jsx("option", { value: "", children: "All customers" }), (customersQ.data || []).map((c) => _jsxs("option", { value: c.id, children: [c.lastName, ", ", c.firstName] }, c.id))] }) }), _jsx(Field, { label: "Type", children: _jsxs("select", { className: "select", value: filterType, onChange: (e) => setFilterType(e.target.value), children: [_jsx("option", { value: "", children: "All types" }), PAYMENT_TYPES.map((t) => _jsx("option", { value: t, children: humanize(t) }, t))] }) }), _jsxs("p", { className: "text-sm text-slate-500 dark:text-slate-400 pb-2", children: ["Received (excl. refunds): ", _jsx("strong", { children: fmtMoney(totalReceived) })] })] }), paymentsQ.isLoading ? _jsx(Spinner, {}) : paymentsQ.isError ? _jsx(ErrorState, { message: errorMessage(paymentsQ.error), onRetry: () => paymentsQ.refetch() }) : filtered.length === 0 ? (_jsx("div", { className: "card", children: _jsx(EmptyState, { title: "No payments match" }) })) : (_jsx("div", { className: "card overflow-x-auto", children: _jsxs("table", { className: "w-full min-w-[760px]", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-slate-200 dark:border-slate-700", children: [_jsx("th", { className: "th", children: "Date" }), _jsx("th", { className: "th", children: "Customer" }), _jsx("th", { className: "th", children: "Type" }), _jsx("th", { className: "th", children: "Method" }), _jsx("th", { className: "th", children: "Reference" }), _jsx("th", { className: "th text-right", children: "Amount" }), _jsx("th", { className: "th text-right", children: "Receipt" })] }) }), _jsx("tbody", { children: pageItems.map((p) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50", children: [_jsx("td", { className: "td whitespace-nowrap", children: fmtDateTime(p.paidAt) }), _jsx("td", { className: "td", children: p.customerName }), _jsx("td", { className: "td", children: humanize(p.type) }), _jsx("td", { className: "td", children: humanize(p.method) }), _jsx("td", { className: "td", children: p.reference || '—' }), _jsxs("td", { className: `td text-right font-medium ${p.type === 'REFUND' ? 'text-red-600 dark:text-red-400' : ''}`, children: [p.type === 'REFUND' ? '−' : '', fmtMoney(p.amount)] }), _jsx("td", { className: "td text-right", children: _jsx("button", { className: "btn-secondary btn-sm", onClick: () => download(`/api/payments/${p.id}/receipt`, `receipt-${p.id}.pdf`).catch((e) => toast(errorMessage(e), 'error')), children: "PDF" }) })] }, p.id))) })] }) })), _jsx(Pagination, { page: page, pageSize: 10, total: filtered.length, onPage: setPage }), _jsx(PaymentFormModal, { open: formOpen, onClose: () => setFormOpen(false) })] }));
}
