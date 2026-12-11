import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useToast } from '../store/AppStore';
import { EmptyState, ErrorState, PageHeader, Pagination, Spinner, errorMessage, usePagination } from '../components/ui';
import { fmtDateTime, humanize } from '../utils/format';
function entityRoute(n) {
    switch (n.entityType) {
        case 'Reservation': return '/reservations';
        case 'Rental': return '/rentals';
        case 'Vehicle': return '/vehicles';
        case 'Customer': return '/customers';
        case 'Maintenance': return '/maintenance';
        case 'Backup':
        case 'Database': return '/settings';
        default: return '/dashboard';
    }
}
export default function NotificationsPage() {
    const toast = useToast();
    const qc = useQueryClient();
    const navigate = useNavigate();
    const [onlyUnread, setOnlyUnread] = useState(false);
    const notificationsQ = useQuery({
        queryKey: ['notifications'],
        queryFn: () => api.get('/api/notifications'),
        placeholderData: keepPreviousData,
    });
    const all = notificationsQ.data || [];
    const filtered = onlyUnread ? all.filter((n) => !n.read) : all;
    const { page, setPage, pageItems } = usePagination(filtered, 15);
    const invalidate = () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['unread'] }); qc.invalidateQueries({ queryKey: ['notifications-mini'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); };
    const readMut = useMutation({
        mutationFn: (id) => api.post(`/api/notifications/${id}/read`),
        onSuccess: () => invalidate(),
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const readAllMut = useMutation({
        mutationFn: () => api.post('/api/notifications/read-all'),
        onSuccess: () => { toast('All notifications marked read.', 'success'); invalidate(); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const open = (n) => {
        if (!n.read)
            readMut.mutate(n.id);
        navigate(entityRoute(n));
    };
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Notifications", subtitle: "Upcoming returns, overdue rentals, expiring documents, maintenance and backup alerts", actions: _jsx("button", { className: "btn-secondary", disabled: readAllMut.isPending || !all.some((n) => !n.read), onClick: () => readAllMut.mutate(), children: "Mark all read" }) }), _jsx("div", { className: "card p-3 mb-4", children: _jsxs("label", { className: "flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300", children: [_jsx("input", { type: "checkbox", checked: onlyUnread, onChange: (e) => setOnlyUnread(e.target.checked) }), " Unread only"] }) }), notificationsQ.isLoading ? _jsx(Spinner, {}) : notificationsQ.isError ? _jsx(ErrorState, { message: errorMessage(notificationsQ.error), onRetry: () => notificationsQ.refetch() }) : filtered.length === 0 ? (_jsx("div", { className: "card", children: _jsx(EmptyState, { title: "No notifications", hint: "The daily scheduler creates alerts for returns, reservations, documents and maintenance." }) })) : (_jsx("div", { className: "card divide-y divide-slate-100 dark:divide-slate-800", children: pageItems.map((n) => (_jsxs("div", { className: `px-4 py-3 flex items-start gap-3 ${n.read ? '' : 'bg-brand-50 dark:bg-slate-800/70'}`, children: [_jsx("span", { className: `mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${n.read ? 'bg-slate-300 dark:bg-slate-600' : 'bg-brand-600'}`, "aria-hidden": true }), _jsxs("div", { className: "flex-1 min-w-0", children: [_jsxs("p", { className: "text-sm font-medium text-slate-800 dark:text-slate-100", children: [n.title, " ", _jsxs("span", { className: "text-xs font-normal text-slate-400", children: ["\u00B7 ", humanize(n.type)] })] }), _jsx("p", { className: "text-sm text-slate-600 dark:text-slate-300", children: n.message }), _jsx("p", { className: "text-xs text-slate-400 mt-0.5", children: fmtDateTime(n.createdAt) })] }), _jsxs("div", { className: "flex gap-1 shrink-0", children: [_jsx("button", { className: "btn-secondary btn-sm", onClick: () => open(n), children: "Open" }), !n.read ? _jsx("button", { className: "btn-ghost btn-sm", onClick: () => readMut.mutate(n.id), children: "Mark read" }) : null] })] }, n.id))) })), _jsx(Pagination, { page: page, pageSize: 15, total: filtered.length, onPage: setPage })] }));
}
