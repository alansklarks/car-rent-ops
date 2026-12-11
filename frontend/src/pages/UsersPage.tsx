import React, { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth, useToast } from '../store/AppStore';
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Spinner, errorMessage } from '../components/ui';
import type { Role, UserDto } from '../types/api';
import { ROLES } from '../types/api';
import { fmtDateTime, humanize } from '../utils/format';

export default function UsersPage() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const isAdmin = user?.role === 'ADMINISTRATOR';

  const usersQ = useQuery<UserDto[]>({
    queryKey: ['users'],
    queryFn: () => api.get<UserDto[]>('/api/auth/users'),
    placeholderData: keepPreviousData,
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserDto | null>(null);
  const [form, setForm] = useState({ username: '', password: '', displayName: '', email: '', role: 'EMPLOYEE' as Role, enabled: true });
  const [error, setError] = useState('');
  const [resetTarget, setResetTarget] = useState<UserDto | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<UserDto | null>(null);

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
    mutationFn: async () => editing
      ? api.put<UserDto>(`/api/auth/users/${editing.id}`, { displayName: form.displayName || null, email: form.email || null, role: form.role, enabled: form.enabled })
      : api.post<UserDto>('/api/auth/users', { username: form.username.trim(), password: form.password, displayName: form.displayName || null, email: form.email || null, role: form.role }),
    onSuccess: () => { toast('User saved.', 'success'); invalidate(); setFormOpen(false); },
    onError: (e) => setError(errorMessage(e)),
  });

  const resetMut = useMutation({
    mutationFn: async () => api.post(`/api/auth/users/${resetTarget!.id}/reset-password`, { newPassword: resetPassword }),
    onSuccess: () => { toast('Password reset.', 'success'); setResetTarget(null); setResetPassword(''); },
    onError: (e) => { toast(errorMessage(e), 'error'); },
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.del(`/api/auth/users/${id}`),
    onSuccess: () => { toast('User deleted.', 'success'); invalidate(); setDeleteTarget(null); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  if (!isAdmin) {
    return (
      <div>
        <PageHeader title="Users" subtitle="Application accounts and roles" />
        <div className="card"><EmptyState title="Administrators only" hint="Only administrators can manage user accounts. Ask an administrator to create or reset your account." /></div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Users" subtitle="Application accounts and roles (Administrator, Manager, Employee, Accountant)"
        actions={<button className="btn-primary" onClick={() => { setEditing(null); setFormOpen(true); }}>Add user</button>} />

      {usersQ.isLoading ? <Spinner /> : usersQ.isError ? <ErrorState message={errorMessage(usersQ.error)} onRetry={() => usersQ.refetch()} /> : (usersQ.data || []).length === 0 ? (
        <div className="card"><EmptyState title="No users" /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="th">Username</th><th className="th">Display name</th><th className="th">Email</th><th className="th">Role</th>
              <th className="th">Enabled</th><th className="th">Last login</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody>
              {(usersQ.data || []).map((u) => (
                <tr key={u.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="td font-medium">{u.username}{u.id === user?.id ? <span className="text-xs text-slate-400 ml-1">(you)</span> : null}</td>
                  <td className="td">{u.displayName || '—'}</td>
                  <td className="td">{u.email || '—'}</td>
                  <td className="td">{humanize(u.role)}</td>
                  <td className="td">{u.enabled ? 'Yes' : 'No'}</td>
                  <td className="td">{fmtDateTime(u.lastLoginAt)}</td>
                  <td className="td">
                    <div className="flex gap-1 justify-end flex-wrap">
                      <button className="btn-secondary btn-sm" onClick={() => { setEditing(u); setFormOpen(true); }}>Edit</button>
                      <button className="btn-secondary btn-sm" onClick={() => { setResetTarget(u); setResetPassword(''); }}>Reset password</button>
                      {u.id !== user?.id ? <button className="btn-ghost btn-sm text-red-600 dark:text-red-400" onClick={() => setDeleteTarget(u)}>Delete</button> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={formOpen} title={editing ? `Edit ${editing.username}` : 'Add user'} onClose={() => setFormOpen(false)}>
        <form className="grid sm:grid-cols-2 gap-3" onSubmit={(e) => {
          e.preventDefault();
          if (!editing) {
            if (form.username.trim().length < 3) { setError('Username must be at least 3 characters.'); return; }
            if (form.password.length < 8) { setError('Password must be at least 8 characters.'); return; }
          }
          setError('');
          saveMut.mutate();
        }}>
          {!editing ? (
            <>
              <Field label="Username *"><input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required /></Field>
              <Field label="Password * (min 8 chars)"><input className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required autoComplete="new-password" /></Field>
            </>
          ) : null}
          <Field label="Display name"><input className="input" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} /></Field>
          <Field label="Email"><input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Role">
            <select className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {ROLES.map((r) => <option key={r} value={r}>{humanize(r)}</option>)}
            </select>
          </Field>
          {editing ? (
            <label className="flex items-center gap-2 text-sm pt-5 text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} /> Enabled
            </label>
          ) : null}
          {error ? <p className="sm:col-span-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p> : null}
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button className="btn-primary" disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save user'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!resetTarget} title={`Reset password — ${resetTarget?.username || ''}`} onClose={() => setResetTarget(null)}>
        <form onSubmit={(e) => { e.preventDefault(); if (resetPassword.length < 8) { toast('Password must be at least 8 characters.', 'error'); return; } resetMut.mutate(); }}>
          <Field label="New password (min 8 chars)"><input className="input" type="password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} required autoComplete="new-password" /></Field>
          <div className="flex justify-end gap-2 mt-4">
            <button type="button" className="btn-secondary" onClick={() => setResetTarget(null)}>Cancel</button>
            <button className="btn-primary" disabled={resetMut.isPending}>{resetMut.isPending ? 'Resetting…' : 'Reset password'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} title="Delete user?"
        message={`User ${deleteTarget?.username} will be permanently deleted and can no longer sign in.`}
        confirmLabel="Delete" danger busy={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)} />
    </div>
  );
}
