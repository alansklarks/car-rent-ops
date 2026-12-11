import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AppStore';
import { errorMessage } from '../components/ui';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-6" aria-label="Sign in">
        <div className="flex items-center gap-2 mb-1">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-brand-600 text-white font-bold">C</span>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">Car Rental Desktop</h1>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Sign in to manage your fleet. Works fully offline — data stays on this computer.</p>

        <label className="label" htmlFor="username">Username</label>
        <input id="username" className="input mb-3" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required autoFocus />

        <label className="label" htmlFor="password">Password</label>
        <input id="password" type="password" className="input mb-3" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />

        {error ? <p className="mb-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 dark:bg-red-950 dark:border-red-800 dark:text-red-300" role="alert">{error}</p> : null}

        <button className="btn-primary w-full justify-center" disabled={busy || !username.trim() || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="text-xs text-slate-400 mt-4">
          First run: administrator <strong>admin</strong> with the password shown at first startup
          (default <strong>admin123</strong> unless <span className="font-mono">CARRENTAL_ADMIN_PASSWORD</span> was set). Change it in Settings after signing in.
        </p>
      </form>
    </div>
  );
}
