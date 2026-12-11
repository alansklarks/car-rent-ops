import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth, useTheme, useToast, hasRole } from '../store/AppStore';
import { ConfirmDialog, EmptyState, ErrorState, Field, PageHeader, Spinner, errorMessage } from '../components/ui';
import { fmtDateTime } from '../utils/format';
const CURRENCIES = ['USD', 'EUR', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY'];
const LANGUAGES = ['en', 'de', 'fr', 'es', 'it', 'pl'];
function Section({ id, title, children }) {
    return (_jsxs("section", { id: id, className: "card p-4 scroll-mt-20", children: [_jsx("h2", { className: "text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3", children: title }), children] }));
}
export default function SettingsPage() {
    const { user, refreshUser } = useAuth();
    const toast = useToast();
    const qc = useQueryClient();
    const { theme, setTheme } = useTheme();
    const isAdmin = hasRole(user, ['ADMINISTRATOR']);
    const settingsQ = useQuery({ queryKey: ['settings'], queryFn: () => api.get('/api/settings') });
    const [vals, setVals] = useState({});
    useEffect(() => { if (settingsQ.data)
        setVals(settingsQ.data); }, [settingsQ.data]);
    const saveMut = useMutation({
        mutationFn: () => api.put('/api/settings', vals),
        onSuccess: (saved) => {
            setVals(saved);
            qc.invalidateQueries({ queryKey: ['settings'] });
            qc.invalidateQueries({ queryKey: ['dashboard'] });
            if (saved.theme === 'dark' || saved.theme === 'light')
                setTheme(saved.theme);
            toast('Settings saved.', 'success');
        },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const set = (k) => (e) => setVals((v) => (Object.assign(Object.assign({}, v), { [k]: e.target.value })));
    // Change password (all signed-in users)
    const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
    const [pwError, setPwError] = useState('');
    const changePwMut = useMutation({
        mutationFn: () => api.post('/api/auth/change-password', { currentPassword: pw.current, newPassword: pw.next }),
        onSuccess: () => { toast('Password changed.', 'success'); setPw({ current: '', next: '', confirm: '' }); setPwError(''); },
        onError: (e) => setPwError(errorMessage(e)),
    });
    // Backup & recovery (administrator)
    const backupsQ = useQuery({
        queryKey: ['backups'],
        queryFn: () => api.get('/api/backup'),
        enabled: isAdmin,
    });
    const [integrity, setIntegrity] = useState('');
    const [restoreTarget, setRestoreTarget] = useState(null);
    const [restoreResult, setRestoreResult] = useState('');
    const createBackupMut = useMutation({
        mutationFn: () => api.post('/api/backup'),
        onSuccess: (r) => { toast(`Backup created${r.fileName ? `: ${r.fileName}` : r.name ? `: ${r.name}` : '.'}`, 'success'); qc.invalidateQueries({ queryKey: ['backups'] }); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const integrityMut = useMutation({
        mutationFn: () => api.get('/api/backup/integrity'),
        onSuccess: (r) => setIntegrity(r.quickCheck),
        onError: (e) => setIntegrity(`error: ${errorMessage(e)}`),
    });
    const restoreMut = useMutation({
        mutationFn: (fileName) => api.post('/api/backup/restore', { fileName }),
        onSuccess: (r) => {
            setRestoreResult(`${r.message}${r.safetyBackup ? ` Safety backup: ${r.safetyBackup}` : ''} Please restart the application now.`);
            setRestoreTarget(null);
            qc.invalidateQueries({ queryKey: ['backups'] });
        },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    if (settingsQ.isLoading)
        return _jsx(Spinner, {});
    if (settingsQ.isError)
        return _jsx(ErrorState, { message: errorMessage(settingsQ.error), onRetry: () => settingsQ.refetch() });
    const numField = (key, label, hint) => (_jsx(Field, { label: label, hint: hint, children: _jsx("input", { className: "input", type: "number", step: "any", value: vals[key] || '', disabled: !isAdmin, onChange: set(key) }) }));
    return (_jsxs("div", { className: "space-y-4 max-w-5xl", children: [_jsx(PageHeader, { title: "Settings", subtitle: isAdmin ? 'Business profile, pricing defaults, backups and app preferences' : 'Your preferences (business settings are administrator-only)' }), !isAdmin ? _jsxs("p", { className: "text-sm text-amber-700 dark:text-amber-300", children: ["You are signed in as ", user === null || user === void 0 ? void 0 : user.role, ". Business and backup settings can only be changed by an administrator; fields below are read-only for you."] }) : null, _jsxs("form", { onSubmit: (e) => { e.preventDefault(); if (isAdmin)
                    saveMut.mutate(); }, className: "space-y-4", children: [_jsx(Section, { title: "Business profile", children: _jsxs("div", { className: "grid sm:grid-cols-2 gap-3", children: [_jsx(Field, { label: "Business name", children: _jsx("input", { className: "input", value: vals.business_name || '', disabled: !isAdmin, onChange: set('business_name') }) }), _jsx(Field, { label: "Tax ID", children: _jsx("input", { className: "input", value: vals.tax_id || '', disabled: !isAdmin, onChange: set('tax_id') }) }), _jsx(Field, { label: "Address", children: _jsx("input", { className: "input", value: vals.business_address || '', disabled: !isAdmin, onChange: set('business_address') }) }), _jsx(Field, { label: "Phone", children: _jsx("input", { className: "input", value: vals.business_phone || '', disabled: !isAdmin, onChange: set('business_phone') }) }), _jsx(Field, { label: "Email", children: _jsx("input", { className: "input", type: "email", value: vals.business_email || '', disabled: !isAdmin, onChange: set('business_email') }) }), _jsx(Field, { label: "Logo path (on this computer)", children: _jsx("input", { className: "input", value: vals.business_logo_path || '', disabled: !isAdmin, onChange: set('business_logo_path') }) }), _jsx(Field, { label: "Default currency", children: _jsx("select", { className: "select", value: vals.currency || 'USD', disabled: !isAdmin, onChange: set('currency'), children: CURRENCIES.map((c) => _jsx("option", { value: c, children: c }, c)) }) }), _jsx(Field, { label: "Language", children: _jsx("select", { className: "select", value: vals.language || 'en', disabled: !isAdmin, onChange: set('language'), children: LANGUAGES.map((c) => _jsx("option", { value: c, children: c }, c)) }) }), _jsx(Field, { label: "Date format", hint: "Java pattern, e.g. yyyy-MM-dd", children: _jsx("input", { className: "input", value: vals.date_format || '', disabled: !isAdmin, onChange: set('date_format') }) }), _jsx(Field, { label: "Time format", hint: "Java pattern, e.g. HH:mm", children: _jsx("input", { className: "input", value: vals.time_format || '', disabled: !isAdmin, onChange: set('time_format') }) }), _jsx(Field, { label: "Time zone", children: _jsx("input", { className: "input", value: vals.timezone || '', disabled: !isAdmin, onChange: set('timezone') }) }), _jsx(Field, { label: "Invoice prefix", hint: "PDF invoices are numbered INV-<year>-0001\u2026", children: _jsx("input", { className: "input", value: vals.invoice_prefix || '', disabled: !isAdmin, onChange: set('invoice_prefix') }) })] }) }), _jsxs(Section, { title: "Pricing & rental defaults", children: [_jsxs("div", { className: "grid sm:grid-cols-2 lg:grid-cols-3 gap-3", children: [numField('default_tax_rate_percent', 'Default tax rate %'), numField('default_deposit_percent', 'Default deposit % of rental'), numField('weekend_surcharge_percent', 'Weekend surcharge %'), numField('late_fee_percent_of_daily', 'Late fee % of daily price / day'), numField('default_mileage_fee_per_km', 'Mileage fee per excess km'), numField('included_mileage_per_day_km', 'Included mileage per rental day (km)'), numField('fuel_price_per_percent', 'Fuel price per missing %')] }), _jsx("p", { className: "text-xs text-slate-400 mt-2", children: "These defaults apply to new reservations/rentals; per-booking overrides are entered on the booking forms. All money math is done by the backend." })] }), _jsx(Section, { title: "Application", children: _jsxs("div", { className: "grid sm:grid-cols-2 gap-3", children: [_jsx(Field, { label: "Theme", children: _jsxs("select", { className: "select", value: theme, onChange: (e) => { setTheme(e.target.value); if (isAdmin)
                                            setVals((v) => (Object.assign(Object.assign({}, v), { theme: e.target.value }))); }, children: [_jsx("option", { value: "light", children: "Light" }), _jsx("option", { value: "dark", children: "Dark" })] }) }), _jsxs("label", { className: "flex items-center gap-2 text-sm pt-6 text-slate-600 dark:text-slate-300", children: [_jsx("input", { type: "checkbox", checked: (vals.minimize_to_tray || 'true') === 'true', disabled: !isAdmin, onChange: (e) => setVals((v) => (Object.assign(Object.assign({}, v), { minimize_to_tray: e.target.checked ? 'true' : 'false' }))) }), "Minimize to system tray instead of quitting"] }), _jsxs("label", { className: "flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300", children: [_jsx("input", { type: "checkbox", checked: (vals.backup_enabled || 'true') === 'true', disabled: !isAdmin, onChange: (e) => setVals((v) => (Object.assign(Object.assign({}, v), { backup_enabled: e.target.checked ? 'true' : 'false' }))) }), "Automatic daily database backup"] }), numField('backup_retention_count', 'Backup copies to keep')] }) }), isAdmin ? (_jsx("div", { className: "flex justify-end", children: _jsx("button", { className: "btn-primary", disabled: saveMut.isPending, children: saveMut.isPending ? 'Saving…' : 'Save settings' }) })) : null] }), _jsx(Section, { id: "backup", title: "Backup & recovery (administrators)", children: isAdmin ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "flex flex-wrap gap-2 mb-3", children: [_jsx("button", { className: "btn-primary", disabled: createBackupMut.isPending, onClick: () => createBackupMut.mutate(), children: createBackupMut.isPending ? 'Creating…' : 'Create backup now' }), _jsx("button", { className: "btn-secondary", disabled: integrityMut.isPending, onClick: () => integrityMut.mutate(), children: integrityMut.isPending ? 'Checking…' : 'Run integrity check' }), integrity ? _jsxs("span", { className: `text-sm ${integrity === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`, children: ["quick_check: ", integrity] }) : null] }), restoreResult ? _jsx("p", { className: "text-sm text-amber-700 dark:text-amber-300 mb-3", role: "alert", children: restoreResult }) : null, backupsQ.isLoading ? _jsx(Spinner, {}) : backupsQ.isError ? _jsx(ErrorState, { message: errorMessage(backupsQ.error), onRetry: () => backupsQ.refetch() }) : (backupsQ.data || []).length === 0 ? (_jsx(EmptyState, { title: "No backups yet", hint: "Automatic daily backups are created at 02:00 when enabled above." })) : (_jsx("div", { className: "overflow-x-auto", children: _jsxs("table", { className: "w-full min-w-[560px]", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "th", children: "File" }), _jsx("th", { className: "th text-right", children: "Size" }), _jsx("th", { className: "th", children: "Modified" }), _jsx("th", { className: "th text-right", children: "Restore" })] }) }), _jsx("tbody", { children: (backupsQ.data || []).map((b) => (_jsxs("tr", { className: "border-t border-slate-100 dark:border-slate-800", children: [_jsx("td", { className: "td font-mono text-xs", children: b.name }), _jsx("td", { className: "td text-right", children: b.sizeBytes !== undefined ? `${Math.round(b.sizeBytes / 1024)} KB` : '—' }), _jsx("td", { className: "td", children: b.modifiedAt ? fmtDateTime(b.modifiedAt) : '—' }), _jsx("td", { className: "td text-right", children: _jsx("button", { className: "btn-secondary btn-sm", onClick: () => setRestoreTarget(b.name), children: "Restore\u2026" }) })] }, b.name))) })] }) })), _jsx("p", { className: "text-xs text-slate-400 mt-2", children: "Restoring validates the file, takes a safety backup of the current database first, and requires restarting the application afterwards (the UI tells you when)." })] })) : _jsx("p", { className: "text-sm text-slate-500 dark:text-slate-400", children: "Only administrators can create or restore backups." }) }), _jsx(Section, { title: "Your password", children: _jsxs("form", { className: "grid sm:grid-cols-3 gap-3 items-end", onSubmit: (e) => {
                        e.preventDefault();
                        if (pw.next.length < 8) {
                            setPwError('New password must be at least 8 characters.');
                            return;
                        }
                        if (pw.next !== pw.confirm) {
                            setPwError('New passwords do not match.');
                            return;
                        }
                        changePwMut.mutate();
                    }, children: [_jsx(Field, { label: "Current password", children: _jsx("input", { className: "input", type: "password", value: pw.current, onChange: (e) => setPw(Object.assign(Object.assign({}, pw), { current: e.target.value })), required: true, autoComplete: "current-password" }) }), _jsx(Field, { label: "New password", children: _jsx("input", { className: "input", type: "password", value: pw.next, onChange: (e) => setPw(Object.assign(Object.assign({}, pw), { next: e.target.value })), required: true, autoComplete: "new-password" }) }), _jsx(Field, { label: "Confirm new password", children: _jsx("input", { className: "input", type: "password", value: pw.confirm, onChange: (e) => setPw(Object.assign(Object.assign({}, pw), { confirm: e.target.value })), required: true, autoComplete: "new-password" }) }), pwError ? _jsx("p", { className: "sm:col-span-3 text-sm text-red-600 dark:text-red-400", role: "alert", children: pwError }) : null, _jsx("div", { className: "sm:col-span-3 flex justify-end", children: _jsx("button", { className: "btn-primary", disabled: changePwMut.isPending, children: changePwMut.isPending ? 'Changing…' : 'Change password' }) })] }) }), _jsx(Section, { id: "about", title: "About Car Rental Desktop", children: _jsxs("div", { className: "text-sm text-slate-600 dark:text-slate-300 space-y-1", children: [_jsxs("p", { children: [_jsx("strong", { children: "Version 1.0.0" }), " \u2014 standalone offline desktop app: JavaFX WebView + React/TypeScript UI, Spring Boot backend in the same JVM, SQLite database, Flyway migrations, system-tray integration."] }), _jsx("p", { children: "Your data lives in the per-user application data directory (see README for macOS/Windows/Linux paths), never in the installation folder, so updates preserve it. Backups are SQLite-safe snapshot files." }), _jsxs("p", { children: ["Signed in as ", user === null || user === void 0 ? void 0 : user.username, " (", user === null || user === void 0 ? void 0 : user.role, "). Backend health: ", _jsx("button", { className: "link", onClick: () => refreshUser(), children: "refresh session" }), "."] })] }) }), _jsx(ConfirmDialog, { open: !!restoreTarget, title: "Restore database?", message: `Restore “${restoreTarget}”? A safety backup of the current database is created first, and the application must be restarted afterwards. Unsaved work will be lost.`, confirmLabel: "Restore & restart required", danger: true, busy: restoreMut.isPending, onCancel: () => setRestoreTarget(null), onConfirm: () => restoreTarget && restoreMut.mutate(restoreTarget) })] }));
}
