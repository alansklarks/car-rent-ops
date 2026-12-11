import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth, useTheme, useToast, hasRole } from '../store/AppStore';
import { ConfirmDialog, EmptyState, ErrorState, Field, PageHeader, Spinner, errorMessage } from '../components/ui';
import type { SettingsMap } from '../types/api';
import { fmtDateTime } from '../utils/format';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY'];
const LANGUAGES = ['en', 'de', 'fr', 'es', 'it', 'pl'];

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card p-4 scroll-mt-20">
      <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">{title}</h2>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const { theme, setTheme } = useTheme();
  const isAdmin = hasRole(user, ['ADMINISTRATOR']);

  const settingsQ = useQuery<SettingsMap>({ queryKey: ['settings'], queryFn: () => api.get<SettingsMap>('/api/settings') });
  const [vals, setVals] = useState<SettingsMap>({});
  useEffect(() => { if (settingsQ.data) setVals(settingsQ.data); }, [settingsQ.data]);

  const saveMut = useMutation({
    mutationFn: () => api.put<SettingsMap>('/api/settings', vals),
    onSuccess: (saved) => {
      setVals(saved);
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      if (saved.theme === 'dark' || saved.theme === 'light') setTheme(saved.theme);
      toast('Settings saved.', 'success');
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setVals((v) => ({ ...v, [k]: e.target.value }));

  // Change password (all signed-in users)
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const changePwMut = useMutation({
    mutationFn: () => api.post('/api/auth/change-password', { currentPassword: pw.current, newPassword: pw.next }),
    onSuccess: () => { toast('Password changed.', 'success'); setPw({ current: '', next: '', confirm: '' }); setPwError(''); },
    onError: (e) => setPwError(errorMessage(e)),
  });

  // Backup & recovery (administrator)
  const backupsQ = useQuery<{ name: string; sizeBytes?: number; modifiedAt?: string }[]>({
    queryKey: ['backups'],
    queryFn: () => api.get('/api/backup'),
    enabled: isAdmin,
  });
  const [integrity, setIntegrity] = useState<string>('');
  const [restoreTarget, setRestoreTarget] = useState<string | null>(null);
  const [restoreResult, setRestoreResult] = useState<string>('');

  const createBackupMut = useMutation({
    mutationFn: () => api.post<{ fileName?: string; name?: string }>('/api/backup'),
    onSuccess: (r) => { toast(`Backup created${r.fileName ? `: ${r.fileName}` : r.name ? `: ${r.name}` : '.'}`, 'success'); qc.invalidateQueries({ queryKey: ['backups'] }); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const integrityMut = useMutation({
    mutationFn: () => api.get<{ quickCheck: string }>('/api/backup/integrity'),
    onSuccess: (r) => setIntegrity(r.quickCheck),
    onError: (e) => setIntegrity(`error: ${errorMessage(e)}`),
  });
  const restoreMut = useMutation({
    mutationFn: (fileName: string) => api.post<{ message: string; safetyBackup?: string }>('/api/backup/restore', { fileName }),
    onSuccess: (r) => {
      setRestoreResult(`${r.message}${r.safetyBackup ? ` Safety backup: ${r.safetyBackup}` : ''} Please restart the application now.`);
      setRestoreTarget(null);
      qc.invalidateQueries({ queryKey: ['backups'] });
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  if (settingsQ.isLoading) return <Spinner />;
  if (settingsQ.isError) return <ErrorState message={errorMessage(settingsQ.error)} onRetry={() => settingsQ.refetch()} />;

  const numField = (key: string, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <input className="input" type="number" step="any" value={vals[key] || ''} disabled={!isAdmin} onChange={set(key)} />
    </Field>
  );

  return (
    <div className="space-y-4 max-w-5xl">
      <PageHeader title="Settings" subtitle={isAdmin ? 'Business profile, pricing defaults, backups and app preferences' : 'Your preferences (business settings are administrator-only)'} />

      {!isAdmin ? <p className="text-sm text-amber-700 dark:text-amber-300">You are signed in as {user?.role}. Business and backup settings can only be changed by an administrator; fields below are read-only for you.</p> : null}

      <form onSubmit={(e) => { e.preventDefault(); if (isAdmin) saveMut.mutate(); }} className="space-y-4">
        <Section title="Business profile">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Business name"><input className="input" value={vals.business_name || ''} disabled={!isAdmin} onChange={set('business_name')} /></Field>
            <Field label="Tax ID"><input className="input" value={vals.tax_id || ''} disabled={!isAdmin} onChange={set('tax_id')} /></Field>
            <Field label="Address"><input className="input" value={vals.business_address || ''} disabled={!isAdmin} onChange={set('business_address')} /></Field>
            <Field label="Phone"><input className="input" value={vals.business_phone || ''} disabled={!isAdmin} onChange={set('business_phone')} /></Field>
            <Field label="Email"><input className="input" type="email" value={vals.business_email || ''} disabled={!isAdmin} onChange={set('business_email')} /></Field>
            <Field label="Logo path (on this computer)"><input className="input" value={vals.business_logo_path || ''} disabled={!isAdmin} onChange={set('business_logo_path')} /></Field>
            <Field label="Default currency">
              <select className="select" value={vals.currency || 'USD'} disabled={!isAdmin} onChange={set('currency')}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Language">
              <select className="select" value={vals.language || 'en'} disabled={!isAdmin} onChange={set('language')}>
                {LANGUAGES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Date format" hint="Java pattern, e.g. yyyy-MM-dd"><input className="input" value={vals.date_format || ''} disabled={!isAdmin} onChange={set('date_format')} /></Field>
            <Field label="Time format" hint="Java pattern, e.g. HH:mm"><input className="input" value={vals.time_format || ''} disabled={!isAdmin} onChange={set('time_format')} /></Field>
            <Field label="Time zone"><input className="input" value={vals.timezone || ''} disabled={!isAdmin} onChange={set('timezone')} /></Field>
            <Field label="Invoice prefix" hint="PDF invoices are numbered INV-&lt;year&gt;-0001…"><input className="input" value={vals.invoice_prefix || ''} disabled={!isAdmin} onChange={set('invoice_prefix')} /></Field>
          </div>
        </Section>

        <Section title="Pricing & rental defaults">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {numField('default_tax_rate_percent', 'Default tax rate %')}
            {numField('default_deposit_percent', 'Default deposit % of rental')}
            {numField('weekend_surcharge_percent', 'Weekend surcharge %')}
            {numField('late_fee_percent_of_daily', 'Late fee % of daily price / day')}
            {numField('default_mileage_fee_per_km', 'Mileage fee per excess km')}
            {numField('included_mileage_per_day_km', 'Included mileage per rental day (km)')}
            {numField('fuel_price_per_percent', 'Fuel price per missing %')}
          </div>
          <p className="text-xs text-slate-400 mt-2">These defaults apply to new reservations/rentals; per-booking overrides are entered on the booking forms. All money math is done by the backend.</p>
        </Section>

        <Section title="Application">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Theme">
              <select className="select" value={theme} onChange={(e) => { setTheme(e.target.value as 'light' | 'dark'); if (isAdmin) setVals((v) => ({ ...v, theme: e.target.value })); }}>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm pt-6 text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={(vals.minimize_to_tray || 'true') === 'true'} disabled={!isAdmin}
                onChange={(e) => setVals((v) => ({ ...v, minimize_to_tray: e.target.checked ? 'true' : 'false' }))} />
              Minimize to system tray instead of quitting
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={(vals.backup_enabled || 'true') === 'true'} disabled={!isAdmin}
                onChange={(e) => setVals((v) => ({ ...v, backup_enabled: e.target.checked ? 'true' : 'false' }))} />
              Automatic daily database backup
            </label>
            {numField('backup_retention_count', 'Backup copies to keep')}
          </div>
        </Section>

        {isAdmin ? (
          <div className="flex justify-end">
            <button className="btn-primary" disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save settings'}</button>
          </div>
        ) : null}
      </form>

      <Section id="backup" title="Backup & recovery (administrators)">
        {isAdmin ? (
          <>
            <div className="flex flex-wrap gap-2 mb-3">
              <button className="btn-primary" disabled={createBackupMut.isPending} onClick={() => createBackupMut.mutate()}>
                {createBackupMut.isPending ? 'Creating…' : 'Create backup now'}
              </button>
              <button className="btn-secondary" disabled={integrityMut.isPending} onClick={() => integrityMut.mutate()}>
                {integrityMut.isPending ? 'Checking…' : 'Run integrity check'}
              </button>
              {integrity ? <span className={`text-sm ${integrity === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>quick_check: {integrity}</span> : null}
            </div>
            {restoreResult ? <p className="text-sm text-amber-700 dark:text-amber-300 mb-3" role="alert">{restoreResult}</p> : null}
            {backupsQ.isLoading ? <Spinner /> : backupsQ.isError ? <ErrorState message={errorMessage(backupsQ.error)} onRetry={() => backupsQ.refetch()} /> : (backupsQ.data || []).length === 0 ? (
              <EmptyState title="No backups yet" hint="Automatic daily backups are created at 02:00 when enabled above." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px]">
                  <thead><tr><th className="th">File</th><th className="th text-right">Size</th><th className="th">Modified</th><th className="th text-right">Restore</th></tr></thead>
                  <tbody>
                    {(backupsQ.data || []).map((b) => (
                      <tr key={b.name} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="td font-mono text-xs">{b.name}</td>
                        <td className="td text-right">{b.sizeBytes !== undefined ? `${Math.round(b.sizeBytes / 1024)} KB` : '—'}</td>
                        <td className="td">{b.modifiedAt ? fmtDateTime(b.modifiedAt) : '—'}</td>
                        <td className="td text-right"><button className="btn-secondary btn-sm" onClick={() => setRestoreTarget(b.name)}>Restore…</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-slate-400 mt-2">Restoring validates the file, takes a safety backup of the current database first, and requires restarting the application afterwards (the UI tells you when).</p>
          </>
        ) : <p className="text-sm text-slate-500 dark:text-slate-400">Only administrators can create or restore backups.</p>}
      </Section>

      <Section title="Your password">
        <form className="grid sm:grid-cols-3 gap-3 items-end" onSubmit={(e) => {
          e.preventDefault();
          if (pw.next.length < 8) { setPwError('New password must be at least 8 characters.'); return; }
          if (pw.next !== pw.confirm) { setPwError('New passwords do not match.'); return; }
          changePwMut.mutate();
        }}>
          <Field label="Current password"><input className="input" type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required autoComplete="current-password" /></Field>
          <Field label="New password"><input className="input" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required autoComplete="new-password" /></Field>
          <Field label="Confirm new password"><input className="input" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required autoComplete="new-password" /></Field>
          {pwError ? <p className="sm:col-span-3 text-sm text-red-600 dark:text-red-400" role="alert">{pwError}</p> : null}
          <div className="sm:col-span-3 flex justify-end"><button className="btn-primary" disabled={changePwMut.isPending}>{changePwMut.isPending ? 'Changing…' : 'Change password'}</button></div>
        </form>
      </Section>

      <Section id="about" title="About Car Rental Desktop">
        <div className="text-sm text-slate-600 dark:text-slate-300 space-y-1">
          <p><strong>Version 1.0.0</strong> — standalone offline desktop app: JavaFX WebView + React/TypeScript UI, Spring Boot backend in the same JVM, SQLite database, Flyway migrations, system-tray integration.</p>
          <p>Your data lives in the per-user application data directory (see README for macOS/Windows/Linux paths), never in the installation folder, so updates preserve it. Backups are SQLite-safe snapshot files.</p>
          <p>Signed in as {user?.username} ({user?.role}). Backend health: <button className="link" onClick={() => refreshUser()}>refresh session</button>.</p>
        </div>
      </Section>

      <ConfirmDialog open={!!restoreTarget} title="Restore database?"
        message={`Restore “${restoreTarget}”? A safety backup of the current database is created first, and the application must be restarted afterwards. Unsaved work will be lost.`}
        confirmLabel="Restore & restart required" danger busy={restoreMut.isPending}
        onCancel={() => setRestoreTarget(null)} onConfirm={() => restoreTarget && restoreMut.mutate(restoreTarget)} />
    </div>
  );
}
