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
import { api } from '../services/api';
import { useAuth, useToast, hasRole } from '../store/AppStore';
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Pagination, Spinner, errorMessage, usePagination } from '../components/ui';
import { EXPENSE_CATEGORIES } from '../types/api';
import { fmtDateTime, fmtMoney, humanize, numOrNull } from '../utils/format';
const EMPTY = { category: 'FUEL', description: '', amount: '', incurredAt: '', vehicleId: '', vendor: '', notes: '' };
function ExpenseModal({ open, initial, onClose }) {
    const toast = useToast();
    const qc = useQueryClient();
    const [form, setForm] = useState(EMPTY);
    const [error, setError] = useState('');
    const vehiclesQ = useQuery({ queryKey: ['vehicles'], queryFn: () => api.get('/api/vehicles'), enabled: open });
    useEffect(() => {
        if (!open)
            return;
        setError('');
        setForm(initial ? {
            category: initial.category, description: initial.description || '', amount: String(initial.amount),
            incurredAt: initial.incurredAt ? initial.incurredAt.slice(0, 16) : '',
            vehicleId: initial.vehicleId ? String(initial.vehicleId) : '', vendor: initial.vendor || '', notes: initial.notes || '',
        } : EMPTY);
    }, [open, initial]);
    const set = (k) => (e) => setForm((f) => (Object.assign(Object.assign({}, f), { [k]: e.target.value })));
    const saveMut = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
            const body = {
                category: form.category.trim(), description: form.description || null, amount: numOrNull(form.amount),
                incurredAt: form.incurredAt ? (form.incurredAt.length === 16 ? `${form.incurredAt}:00` : form.incurredAt) : null,
                vehicleId: form.vehicleId ? Number(form.vehicleId) : null, vendor: form.vendor || null, notes: form.notes || null,
            };
            return initial ? api.put(`/api/expenses/${initial.id}`, body) : api.post('/api/expenses', body);
        }),
        onSuccess: () => { toast('Expense saved.', 'success'); qc.invalidateQueries({ queryKey: ['expenses'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); onClose(); },
        onError: (e) => setError(errorMessage(e)),
    });
    return (_jsx(Modal, { open: open, title: initial ? 'Edit expense' : 'Add expense', onClose: onClose, children: _jsxs("form", { className: "grid sm:grid-cols-2 gap-3", onSubmit: (e) => {
                e.preventDefault();
                if (!form.category.trim()) {
                    setError('Category is required.');
                    return;
                }
                if (numOrNull(form.amount) === null || Number(form.amount) <= 0) {
                    setError('Enter an amount greater than zero.');
                    return;
                }
                setError('');
                saveMut.mutate();
            }, children: [_jsxs(Field, { label: "Category *", children: [_jsx("input", { className: "input", list: "expense-categories", value: form.category, onChange: set('category'), required: true }), _jsx("datalist", { id: "expense-categories", children: EXPENSE_CATEGORIES.map((c) => _jsx("option", { value: c }, c)) })] }), _jsx(Field, { label: "Amount *", children: _jsx("input", { className: "input", type: "number", step: "0.01", min: "0.01", value: form.amount, onChange: set('amount'), required: true }) }), _jsx(Field, { label: "Date/time", hint: "Blank = now.", children: _jsx("input", { className: "input", type: "datetime-local", value: form.incurredAt, onChange: set('incurredAt') }) }), _jsx(Field, { label: "Vehicle (optional)", children: _jsxs("select", { className: "select", value: form.vehicleId, onChange: set('vehicleId'), children: [_jsx("option", { value: "", children: "No vehicle" }), (vehiclesQ.data || []).map((v) => _jsxs("option", { value: v.id, children: [v.manufacturer, " ", v.model, " (", v.registrationNumber, ")"] }, v.id))] }) }), _jsx(Field, { label: "Vendor", children: _jsx("input", { className: "input", value: form.vendor, onChange: set('vendor') }) }), _jsx(Field, { label: "Description", children: _jsx("input", { className: "input", value: form.description, onChange: set('description') }) }), _jsx("div", { className: "sm:col-span-2", children: _jsx(Field, { label: "Notes", children: _jsx("input", { className: "input", value: form.notes, onChange: set('notes') }) }) }), error ? _jsx("p", { className: "sm:col-span-2 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "sm:col-span-2 flex justify-end gap-2", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: onClose, children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: saveMut.isPending, children: saveMut.isPending ? 'Saving…' : 'Save expense' })] })] }) }));
}
export default function ExpensesPage() {
    const { user } = useAuth();
    const toast = useToast();
    const qc = useQueryClient();
    const canCreate = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'ACCOUNTANT']);
    const canDelete = hasRole(user, ['ADMINISTRATOR', 'ACCOUNTANT']);
    const [category, setCategory] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const expensesQ = useQuery({ queryKey: ['expenses'], queryFn: () => api.get('/api/expenses'), placeholderData: keepPreviousData });
    const all = expensesQ.data || [];
    const categories = Array.from(new Set(all.map((e) => e.category))).sort();
    const filtered = all.filter((e) => !category || e.category === category);
    const total = filtered.reduce((s, e) => s + Number(e.amount), 0);
    const { page, setPage, pageItems } = usePagination(filtered, 10);
    const deleteMut = useMutation({
        mutationFn: (id) => api.del(`/api/expenses/${id}`),
        onSuccess: () => { toast('Expense deleted.', 'success'); qc.invalidateQueries({ queryKey: ['expenses'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); setDeleteTarget(null); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Expenses", subtitle: "Fuel, maintenance, insurance and operating costs", actions: canCreate ? _jsx("button", { className: "btn-primary", onClick: () => { setEditing(null); setFormOpen(true); }, children: "Add expense" }) : undefined }), _jsxs("div", { className: "card p-3 mb-4 flex flex-wrap gap-2 items-end", children: [_jsx(Field, { label: "Category", children: _jsxs("select", { className: "select", value: category, onChange: (e) => setCategory(e.target.value), children: [_jsx("option", { value: "", children: "All categories" }), categories.map((c) => _jsx("option", { value: c, children: humanize(c) }, c))] }) }), _jsxs("p", { className: "text-sm text-slate-500 dark:text-slate-400 pb-2", children: ["Total shown: ", _jsx("strong", { children: fmtMoney(total) })] }), _jsx("p", { className: "text-xs text-slate-400 pb-2.5", children: "Completed maintenance automatically creates a MAINTENANCE expense." })] }), expensesQ.isLoading ? _jsx(Spinner, {}) : expensesQ.isError ? _jsx(ErrorState, { message: errorMessage(expensesQ.error), onRetry: () => expensesQ.refetch() }) : filtered.length === 0 ? (_jsx("div", { className: "card", children: _jsx(EmptyState, { title: "No expenses found" }) })) : (_jsx("div", { className: "card overflow-x-auto", children: _jsxs("table", { className: "w-full min-w-[720px]", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-slate-200 dark:border-slate-700", children: [_jsx("th", { className: "th", children: "Date" }), _jsx("th", { className: "th", children: "Category" }), _jsx("th", { className: "th", children: "Description" }), _jsx("th", { className: "th", children: "Vehicle" }), _jsx("th", { className: "th", children: "Vendor" }), _jsx("th", { className: "th text-right", children: "Amount" }), _jsx("th", { className: "th text-right", children: "Actions" })] }) }), _jsx("tbody", { children: pageItems.map((e) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50", children: [_jsx("td", { className: "td whitespace-nowrap", children: fmtDateTime(e.incurredAt) }), _jsx("td", { className: "td", children: humanize(e.category) }), _jsx("td", { className: "td", children: e.description || '—' }), _jsx("td", { className: "td", children: e.vehicleLabel || '—' }), _jsx("td", { className: "td", children: e.vendor || '—' }), _jsx("td", { className: "td text-right font-medium", children: fmtMoney(e.amount) }), _jsx("td", { className: "td", children: _jsxs("div", { className: "flex gap-1 justify-end", children: [canCreate ? _jsx("button", { className: "btn-secondary btn-sm", onClick: () => { setEditing(e); setFormOpen(true); }, children: "Edit" }) : null, canDelete ? _jsx("button", { className: "btn-ghost btn-sm text-red-600 dark:text-red-400", onClick: () => setDeleteTarget(e), children: "Delete" }) : null] }) })] }, e.id))) })] }) })), _jsx(Pagination, { page: page, pageSize: 10, total: filtered.length, onPage: setPage }), _jsx(ExpenseModal, { open: formOpen, initial: editing, onClose: () => setFormOpen(false) }), _jsx(ConfirmDialog, { open: !!deleteTarget, title: "Delete expense?", message: `${deleteTarget === null || deleteTarget === void 0 ? void 0 : deleteTarget.category} expense of ${fmtMoney(deleteTarget === null || deleteTarget === void 0 ? void 0 : deleteTarget.amount)} will be permanently deleted.`, confirmLabel: "Delete", danger: true, busy: deleteMut.isPending, onCancel: () => setDeleteTarget(null), onConfirm: () => deleteTarget && deleteMut.mutate(deleteTarget.id) })] }));
}
