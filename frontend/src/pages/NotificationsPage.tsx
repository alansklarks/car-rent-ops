import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useToast } from '../store/AppStore';
import { EmptyState, ErrorState, PageHeader, Pagination, Spinner, errorMessage, usePagination } from '../components/ui';
import type { NotificationDto } from '../types/api';
import { fmtDateTime, humanize } from '../utils/format';

function entityRoute(n: NotificationDto): string {
  switch (n.entityType) {
    case 'Reservation': return '/reservations';
    case 'Rental': return '/rentals';
    case 'Vehicle': return '/vehicles';
    case 'Customer': return '/customers';
    case 'Maintenance': return '/maintenance';
    case 'Backup': case 'Database': return '/settings';
    default: return '/dashboard';
  }
}

export default function NotificationsPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [onlyUnread, setOnlyUnread] = useState(false);

  const notificationsQ = useQuery<NotificationDto[]>({
    queryKey: ['notifications'],
    queryFn: () => api.get<NotificationDto[]>('/api/notifications'),
    placeholderData: keepPreviousData,
  });
  const all = notificationsQ.data || [];
  const filtered = onlyUnread ? all.filter((n) => !n.read) : all;
  const { page, setPage, pageItems } = usePagination(filtered, 15);

  const invalidate = () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['unread'] }); qc.invalidateQueries({ queryKey: ['notifications-mini'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); };

  const readMut = useMutation({
    mutationFn: (id: number) => api.post<NotificationDto>(`/api/notifications/${id}/read`),
    onSuccess: () => invalidate(),
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const readAllMut = useMutation({
    mutationFn: () => api.post('/api/notifications/read-all'),
    onSuccess: () => { toast('All notifications marked read.', 'success'); invalidate(); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  const open = (n: NotificationDto) => {
    if (!n.read) readMut.mutate(n.id);
    navigate(entityRoute(n));
  };

  return (
    <div>
      <PageHeader title="Notifications" subtitle="Upcoming returns, overdue rentals, expiring documents, maintenance and backup alerts"
        actions={<button className="btn-secondary" disabled={readAllMut.isPending || !all.some((n) => !n.read)} onClick={() => readAllMut.mutate()}>Mark all read</button>} />

      <div className="card p-3 mb-4">
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={onlyUnread} onChange={(e) => setOnlyUnread(e.target.checked)} /> Unread only
        </label>
      </div>

      {notificationsQ.isLoading ? <Spinner /> : notificationsQ.isError ? <ErrorState message={errorMessage(notificationsQ.error)} onRetry={() => notificationsQ.refetch()} /> : filtered.length === 0 ? (
        <div className="card"><EmptyState title="No notifications" hint="The daily scheduler creates alerts for returns, reservations, documents and maintenance." /></div>
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {pageItems.map((n) => (
            <div key={n.id} className={`px-4 py-3 flex items-start gap-3 ${n.read ? '' : 'bg-brand-50 dark:bg-slate-800/70'}`}>
              <span className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${n.read ? 'bg-slate-300 dark:bg-slate-600' : 'bg-brand-600'}`} aria-hidden />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {n.title} <span className="text-xs font-normal text-slate-400">· {humanize(n.type)}</span>
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
                <p className="text-xs text-slate-400 mt-0.5">{fmtDateTime(n.createdAt)}</p>
              </div>
              <div className="flex gap-1 shrink-0">
                <button className="btn-secondary btn-sm" onClick={() => open(n)}>Open</button>
                {!n.read ? <button className="btn-ghost btn-sm" onClick={() => readMut.mutate(n.id)}>Mark read</button> : null}
              </div>
            </div>
          ))}
        </div>
      )}
      <Pagination page={page} pageSize={15} total={filtered.length} onPage={setPage} />
    </div>
  );
}
