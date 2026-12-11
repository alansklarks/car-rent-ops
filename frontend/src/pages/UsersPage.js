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
import { useAuth, useToast } from '../store/AppStore';
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Spinner, errorMessage } from '../components/ui';
import { ROLES } from '../types/api';
import { fmtDateTime, humanize } from '../utils/format';
export default function UsersPage() {
    const { user } = useAuth();
    const toast = useToast();
    const qc = useQueryClient();
    const isAdmin = (user === null || user === void 0 ? void 0 : user.role) === 'ADMINISTRATOR';
    const usersQ = useQuery({
        queryKey: ['users'],
        queryFn: () => api.get('/api/auth/users'),
        placeholderData: keepPreviousData,
    });
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({ username: '', password: '', displayName: '', email: '', role: 'EMPLOYEE', enabled: true });
    const [error, setError] = useState('');
    const [resetTarget, setResetTarget] = useState(null);
    const [resetPassword, setResetPassword] = useState('');
    const [deleteTarget, setDeleteTarget] = useState(null);
    useEffect(() => {
        if (formOpen) {
            setError('');
            setForm(editing ? {
                username: editing.username, password: '', displayName: editing.displayName || '',
                email: editing.email || '', role: editing.role, enabled: editing.enabled,
            } : { username: '', password: '', displayName: '', email: '', role: 'EMPLOYEE', enabled: true });
        }
    }, [formOpen, editing]);
    const invalidate = () => qc.invalidateQueries({ queryKey: ['users'] });
    const saveMut = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () {
            return editing
                ? api.put(`/api/auth/users/${editing.id}`, { displayName: form.displayName || null, email: form.email || null, role: form.role, enabled: form.enabled })
                : api.post('/api/auth/users', { username: form.username.trim(), password: form.password, displayName: form.displayName || null, email: form.email || null, role: form.role });
        }),
        onSuccess: () => { toast('User saved.', 'success'); invalidate(); setFormOpen(false); },
        onError: (e) => setError(errorMessage(e)),
    });
    const resetMut = useMutation({
        mutationFn: () => __awaiter(this, void 0, void 0, function* () { return api.post(`/api/auth/users/${resetTarget.id}/reset-password`, { newPassword: resetPassword }); }),
        onSuccess: () => { toast('Password reset.', 'success'); setResetTarget(null); setResetPassword(''); },
        onError: (e) => { toast(errorMessage(e), 'error'); },
    });
    const deleteMut = useMutation({
        mutationFn: (id) => api.del(`/api/auth/users/${id}`),
        onSuccess: () => { toast('User deleted.', 'success'); invalidate(); setDeleteTarget(null); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    if (!isAdmin) {
        return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Users", subtitle: "Application accounts and roles" }), _jsx("div", { className: "card", children: _jsx(EmptyState, { title: "Administrators only", hint: "Only administrators can manage user accounts. Ask an administrator to create or reset your account." }) })] }));
    }
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Users", subtitle: "Application accounts and roles (Administrator, Manager, Employee, Accountant)", actions: _jsx("button", { className: "btn-primary", onClick: () => { setEditing(null); setFormOpen(true); }, children: "Add user" }) }), usersQ.isLoading ? _jsx(Spinner, {}) : usersQ.isError ? _jsx(ErrorState, { message: errorMessage(usersQ.error), onRetry: () => usersQ.refetch() }) : (usersQ.data || []).length === 0 ? (_jsx("div", { className: "card", children: _jsx(EmptyState, { title: "No users" }) })) : (_jsx("div", { className: "card overflow-x-auto", children: _jsxs("table", { className: "w-full min-w-[720px]", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-slate-200 dark:border-slate-700", children: [_jsx("th", { className: "th", children: "Username" }), _jsx("th", { className: "th", children: "Display name" }), _jsx("th", { className: "th", children: "Email" }), _jsx("th", { className: "th", children: "Role" }), _jsx("th", { className: "th", children: "Enabled" }), _jsx("th", { className: "th", children: "Last login" }), _jsx("th", { className: "th text-right", children: "Actions" })] }) }), _jsx("tbody", { children: (usersQ.data || []).map((u) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50", children: [_jsxs("td", { className: "td font-medium", children: [u.username, u.id === (user === null || user === void 0 ? void 0 : user.id) ? _jsx("span", { className: "text-xs text-slate-400 ml-1", children: "(you)" }) : null] }), _jsx("td", { className: "td", children: u.displayName || '—' }), _jsx("td", { className: "td", children: u.email || '—' }), _jsx("td", { className: "td", children: humanize(u.role) }), _jsx("td", { className: "td", children: u.enabled ? 'Yes' : 'No' }), _jsx("td", { className: "td", children: fmtDateTime(u.lastLoginAt) }), _jsx("td", { className: "td", children: _jsxs("div", { className: "flex gap-1 justify-end flex-wrap", children: [_jsx("button", { className: "btn-secondary btn-sm", onClick: () => { setEditing(u); setFormOpen(true); }, children: "Edit" }), _jsx("button", { className: "btn-secondary btn-sm", onClick: () => { setResetTarget(u); setResetPassword(''); }, children: "Reset password" }), u.id !== (user === null || user === void 0 ? void 0 : user.id) ? _jsx("button", { className: "btn-ghost btn-sm text-red-600 dark:text-red-400", onClick: () => setDeleteTarget(u), children: "Delete" }) : null] }) })] }, u.id))) })] }) })), _jsx(Modal, { open: formOpen, title: editing ? `Edit ${editing.username}` : 'Add user', onClose: () => setFormOpen(false), children: _jsxs("form", { className: "grid sm:grid-cols-2 gap-3", onSubmit: (e) => {
                        e.preventDefault();
                        if (!editing) {
                            if (form.username.trim().length < 3) {
                                setError('Username must be at least 3 characters.');
                                return;
                            }
                            if (form.password.length < 8) {
                                setError('Password must be at least 8 characters.');
                                return;
                            }
                        }
                        setError('');
                        saveMut.mutate();
                    }, children: [!editing ? (_jsxs(_Fragment, { children: [_jsx(Field, { label: "Username *", children: _jsx("input", { className: "input", value: form.username, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { username: e.target.value })), required: true }) }), _jsx(Field, { label: "Password * (min 8 chars)", children: _jsx("input", { className: "input", type: "password", value: form.password, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { password: e.target.value })), required: true, autoComplete: "new-password" }) })] })) : null, _jsx(Field, { label: "Display name", children: _jsx("input", { className: "input", value: form.displayName, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { displayName: e.target.value })) }) }), _jsx(Field, { label: "Email", children: _jsx("input", { className: "input", type: "email", value: form.email, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { email: e.target.value })) }) }), _jsx(Field, { label: "Role", children: _jsx("select", { className: "select", value: form.role, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { role: e.target.value })), children: ROLES.map((r) => _jsx("option", { value: r, children: humanize(r) }, r)) }) }), editing ? (_jsxs("label", { className: "flex items-center gap-2 text-sm pt-5 text-slate-600 dark:text-slate-300", children: [_jsx("input", { type: "checkbox", checked: form.enabled, onChange: (e) => setForm(Object.assign(Object.assign({}, form), { enabled: e.target.checked })) }), " Enabled"] })) : null, error ? _jsx("p", { className: "sm:col-span-2 text-sm text-red-600 dark:text-red-400", role: "alert", children: error }) : null, _jsxs("div", { className: "sm:col-span-2 flex justify-end gap-2", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: () => setFormOpen(false), children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: saveMut.isPending, children: saveMut.isPending ? 'Saving…' : 'Save user' })] })] }) }), _jsx(Modal, { open: !!resetTarget, title: `Reset password — ${(resetTarget === null || resetTarget === void 0 ? void 0 : resetTarget.username) || ''}`, onClose: () => setResetTarget(null), children: _jsxs("form", { onSubmit: (e) => { e.preventDefault(); if (resetPassword.length < 8) {
                        toast('Password must be at least 8 characters.', 'error');
                        return;
                    } resetMut.mutate(); }, children: [_jsx(Field, { label: "New password (min 8 chars)", children: _jsx("input", { className: "input", type: "password", value: resetPassword, onChange: (e) => setResetPassword(e.target.value), required: true, autoComplete: "new-password" }) }), _jsxs("div", { className: "flex justify-end gap-2 mt-4", children: [_jsx("button", { type: "button", className: "btn-secondary", onClick: () => setResetTarget(null), children: "Cancel" }), _jsx("button", { className: "btn-primary", disabled: resetMut.isPending, children: resetMut.isPending ? 'Resetting…' : 'Reset password' })] })] }) }), _jsx(ConfirmDialog, { open: !!deleteTarget, title: "Delete user?", message: `User ${deleteTarget === null || deleteTarget === void 0 ? void 0 : deleteTarget.username} will be permanently deleted and can no longer sign in.`, confirmLabel: "Delete", danger: true, busy: deleteMut.isPending, onCancel: () => setDeleteTarget(null), onConfirm: () => deleteTarget && deleteMut.mutate(deleteTarget.id) })] }));
}
