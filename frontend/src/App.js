import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, ThemeProvider, ToastProvider, useAuth } from './store/AppStore';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import VehiclesPage from './pages/VehiclesPage';
import CustomersPage from './pages/CustomersPage';
import ReservationsPage from './pages/ReservationsPage';
import ReservationFormPage from './pages/ReservationFormPage';
import RentalsPage from './pages/RentalsPage';
import RentalFormPage from './pages/RentalFormPage';
import CalendarPage from './pages/CalendarPage';
import PaymentsPage from './pages/PaymentsPage';
import ExpensesPage from './pages/ExpensesPage';
import MaintenancePage from './pages/MaintenancePage';
import ReportsPage from './pages/ReportsPage';
import NotificationsPage from './pages/NotificationsPage';
import UsersPage from './pages/UsersPage';
import SettingsPage from './pages/SettingsPage';
function RequireAuth({ children }) {
    const { user } = useAuth();
    const location = useLocation();
    if (!user)
        return _jsx(Navigate, { to: "/login", replace: true, state: { from: location.pathname + location.search } });
    return _jsx(_Fragment, { children: children });
}
// Alt+1..9 quick navigation (documented in the sidebar footer).
const SHORTCUTS = {
    '1': '/dashboard', '2': '/vehicles', '3': '/customers', '4': '/reservations',
    '5': '/rentals', '6': '/calendar', '7': '/payments', '8': '/reports', '9': '/settings',
};
function ShortcutWatcher() {
    const navigate = useNavigate();
    useEffect(() => {
        const onKey = (e) => {
            if (!e.altKey)
                return;
            const target = e.target;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'))
                return;
            const dest = SHORTCUTS[e.key];
            if (dest) {
                e.preventDefault();
                navigate(dest);
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [navigate]);
    return null;
}
export default function App() {
    return (_jsx(ThemeProvider, { children: _jsx(AuthProvider, { children: _jsxs(ToastProvider, { children: [_jsx(ShortcutWatcher, {}), _jsxs(Routes, { children: [_jsx(Route, { path: "/login", element: _jsx(LoginPage, {}) }), _jsxs(Route, { element: _jsx(RequireAuth, { children: _jsx(Layout, {}) }), children: [_jsx(Route, { index: true, element: _jsx(Navigate, { to: "/dashboard", replace: true }) }), _jsx(Route, { path: "/dashboard", element: _jsx(DashboardPage, {}) }), _jsx(Route, { path: "/vehicles", element: _jsx(VehiclesPage, {}) }), _jsx(Route, { path: "/customers", element: _jsx(CustomersPage, {}) }), _jsx(Route, { path: "/reservations", element: _jsx(ReservationsPage, {}) }), _jsx(Route, { path: "/reservations/new", element: _jsx(ReservationFormPage, {}) }), _jsx(Route, { path: "/reservations/:id/edit", element: _jsx(ReservationFormPage, {}) }), _jsx(Route, { path: "/rentals", element: _jsx(RentalsPage, {}) }), _jsx(Route, { path: "/rentals/new", element: _jsx(RentalFormPage, {}) }), _jsx(Route, { path: "/calendar", element: _jsx(CalendarPage, {}) }), _jsx(Route, { path: "/payments", element: _jsx(PaymentsPage, {}) }), _jsx(Route, { path: "/expenses", element: _jsx(ExpensesPage, {}) }), _jsx(Route, { path: "/maintenance", element: _jsx(MaintenancePage, {}) }), _jsx(Route, { path: "/reports", element: _jsx(ReportsPage, {}) }), _jsx(Route, { path: "/notifications", element: _jsx(NotificationsPage, {}) }), _jsx(Route, { path: "/users", element: _jsx(UsersPage, {}) }), _jsx(Route, { path: "/settings", element: _jsx(SettingsPage, {}) }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/dashboard", replace: true }) })] })] })] }) }) }));
}
