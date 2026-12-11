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
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AppStore';
import { errorMessage } from '../components/ui';
export default function LoginPage() {
    var _a;
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [username, setUsername] = useState('admin');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const from = ((_a = location.state) === null || _a === void 0 ? void 0 : _a.from) || '/dashboard';
    const submit = (e) => __awaiter(this, void 0, void 0, function* () {
        e.preventDefault();
        setError('');
        setBusy(true);
        try {
            yield login(username.trim(), password);
            navigate(from, { replace: true });
        }
        catch (err) {
            setError(errorMessage(err));
        }
        finally {
            setBusy(false);
        }
    });
    return (_jsx("div", { className: "min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-4", children: _jsxs("form", { onSubmit: submit, className: "card w-full max-w-sm p-6", "aria-label": "Sign in", children: [_jsxs("div", { className: "flex items-center gap-2 mb-1", children: [_jsx("span", { className: "inline-flex h-9 w-9 items-center justify-center rounded-md bg-brand-600 text-white font-bold", children: "C" }), _jsx("h1", { className: "text-lg font-semibold text-slate-900 dark:text-white", children: "Car Rental Desktop" })] }), _jsx("p", { className: "text-sm text-slate-500 dark:text-slate-400 mb-4", children: "Sign in to manage your fleet. Works fully offline \u2014 data stays on this computer." }), _jsx("label", { className: "label", htmlFor: "username", children: "Username" }), _jsx("input", { id: "username", className: "input mb-3", value: username, onChange: (e) => setUsername(e.target.value), autoComplete: "username", required: true, autoFocus: true }), _jsx("label", { className: "label", htmlFor: "password", children: "Password" }), _jsx("input", { id: "password", type: "password", className: "input mb-3", value: password, onChange: (e) => setPassword(e.target.value), autoComplete: "current-password", required: true }), error ? _jsx("p", { className: "mb-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 dark:bg-red-950 dark:border-red-800 dark:text-red-300", role: "alert", children: error }) : null, _jsx("button", { className: "btn-primary w-full justify-center", disabled: busy || !username.trim() || !password, children: busy ? 'Signing in…' : 'Sign in' }), _jsxs("p", { className: "text-xs text-slate-400 mt-4", children: ["First run: administrator ", _jsx("strong", { children: "admin" }), " with the password shown at first startup (default ", _jsx("strong", { children: "admin123" }), " unless ", _jsx("span", { className: "font-mono", children: "CARRENTAL_ADMIN_PASSWORD" }), " was set). Change it in Settings after signing in."] })] }) }));
}
