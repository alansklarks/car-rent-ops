import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth, hasRole } from '../store/AppStore';
import { EmptyState, ErrorState, PageHeader, Spinner, StatCard, StatusBadge, errorMessage } from '../components/ui';
import { BarChart, ChartCard, DonutChart, HBars, LineChart } from '../components/Charts';
import type { DashboardDto, ReportDto } from '../types/api';
import { fmtDateTime, fmtMoney } from '../utils/format';

export default function DashboardPage() {
  const { user } = useAuth();
  const dashQ = useQuery<DashboardDto>({ queryKey: ['dashboard'], queryFn: () => api.get<DashboardDto>('/api/dashboard') });
  const canReport = hasRole(user, ['ADMINISTRATOR', 'MANAGER', 'ACCOUNTANT']);
  const reportQ = useQuery<ReportDto>({
    queryKey: ['dashboard-report'],
    queryFn: () => api.get<ReportDto>('/api/reports'),
    enabled: canReport,
  });

  const settingsQ = useQuery<Record<string, string>>({
    queryKey: ['settings'],
    queryFn: () => api.get<Record<string, string>>('/api/settings'),
  });
  const currency = settingsQ.data?.currency || 'USD';
  const d = dashQ.data;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Fleet, rentals and money at a glance"
        actions={(
          <>
            <Link className="btn-secondary" to="/reservations/new">New reservation</Link>
            <Link className="btn-primary" to="/rentals/new">Start rental</Link>
          </>
        )}
      />

      {dashQ.isLoading ? <Spinner /> : null}
      {dashQ.isError ? <ErrorState message={errorMessage(dashQ.error)} onRetry={() => dashQ.refetch()} /> : null}

      {d ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 mb-4">
            <StatCard label="Total vehicles" value={d.totalVehicles} sub={`${d.availableVehicles} available · ${d.reservedVehicles} reserved`} />
            <StatCard label="Rented now" value={d.rentedVehicles} sub={`${d.activeRentals} active rentals`} />
            <StatCard label="Under maintenance" value={d.maintenanceVehicles} />
            <StatCard label="Overdue rentals" value={d.overdueRentals} danger={d.overdueRentals > 0} sub="needs attention" />
            <StatCard label="Today's reservations" value={d.todayReservations} />
            <StatCard label="Returns due today" value={d.todayReturns} />
            <StatCard label="Monthly revenue" value={fmtMoney(d.monthlyRevenue, currency)} />
            <StatCard label="Estimated profit (month)" value={fmtMoney(d.estimatedProfit, currency)} sub={`expenses ${fmtMoney(d.monthlyExpenses, currency)}`} />
            <StatCard label="Outstanding payments" value={fmtMoney(d.outstandingPayments, currency)} danger={Number(d.outstandingPayments) > 0} />
          </div>

          {canReport && reportQ.data ? (
            <div className="grid lg:grid-cols-2 gap-4 mb-4">
              <ChartCard title="Monthly revenue (payments received, last 12 months)">
                <BarChart data={reportQ.data.monthlyRevenue} color="#059669" />
              </ChartCard>
              <ChartCard title="Monthly expenses (last 12 months)">
                <BarChart data={reportQ.data.monthlyExpenses} color="#d97706" />
              </ChartCard>
              <ChartCard title="Revenue by vehicle category (selected period)">
                <DonutChart data={reportQ.data.revenueByCategory} />
              </ChartCard>
              <ChartCard title="Vehicle utilization (rentals per 100 days, in period)">
                <HBars data={reportQ.data.utilization} suffix="%" />
              </ChartCard>
            </div>
          ) : null}
          {canReport && reportQ.isLoading ? <Spinner label="Loading charts…" /> : null}

          <div className="grid lg:grid-cols-2 gap-4">
            <div className="card p-4">
              <h3 className="text-sm font-semibold mb-2 text-slate-800 dark:text-slate-100">Upcoming reservations</h3>
              {d.upcomingReservations.length === 0 ? <EmptyState title="No upcoming reservations" /> : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {d.upcomingReservations.slice(0, 8).map((r) => (
                    <li key={r.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                      <span>
                        <Link className="link font-medium" to="/reservations">{r.code}</Link>{' '}
                        <span className="text-slate-600 dark:text-slate-300">{r.customerName} · {r.vehicleLabel}</span>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 shrink-0">{fmtDateTime(r.pickupAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-4">
              <h3 className="text-sm font-semibold mb-2 text-slate-800 dark:text-slate-100">Overdue rentals</h3>
              {d.overdueList.length === 0 ? <EmptyState title="Nothing overdue" hint="Overdue returns will show up here automatically." /> : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {d.overdueList.slice(0, 8).map((r) => (
                    <li key={r.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                      <span>
                        <Link className="link font-medium" to={`/rentals${r.id ? '' : ''}`}>{r.code}</Link>{' '}
                        <span className="text-slate-600 dark:text-slate-300">{r.customerName} · {r.vehicleLabel}</span>
                      </span>
                      <span className="text-red-600 dark:text-red-400 shrink-0">due {fmtDateTime(r.plannedReturnAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-4">
              <h3 className="text-sm font-semibold mb-2 text-slate-800 dark:text-slate-100">Important notifications</h3>
              {d.notifications.length === 0 ? <EmptyState title="No unread notifications" /> : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {d.notifications.slice(0, 8).map((n) => (
                    <li key={n.id} className="py-2 text-sm">
                      <p className="font-medium text-slate-700 dark:text-slate-200">{n.title}</p>
                      <p className="text-slate-500 dark:text-slate-400">{n.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-4">
              <h3 className="text-sm font-semibold mb-2 text-slate-800 dark:text-slate-100">Recent activity</h3>
              {d.recentActivities.length === 0 ? <EmptyState title="No activity yet" /> : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {d.recentActivities.slice(0, 8).map((a, i) => (
                    <li key={i} className="py-2 text-sm text-slate-600 dark:text-slate-300">
                      <span className="font-medium text-slate-800 dark:text-slate-100">{a.username}</span> {a.action} {a.entityType}
                      {a.entityId ? ` #${a.entityId}` : ''} · <span className="text-slate-400">{fmtDateTime(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4 mt-4">
            <ChartCard title="Rental statistics (rentals started per month, from revenue series period)">
              {reportQ.data ? <LineChart data={reportQ.data.monthlyRevenue} currency={currency} /> : <p className="text-sm text-slate-400">Charts are available to administrators, managers and accountants.</p>}
            </ChartCard>
            <div className="card p-4">
              <h3 className="text-sm font-semibold mb-2 text-slate-800 dark:text-slate-100">Fleet status</h3>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status="AVAILABLE" /><span className="text-sm">{d.availableVehicles}</span>
                <StatusBadge status="RESERVED" /><span className="text-sm">{d.reservedVehicles}</span>
                <StatusBadge status="RENTED" /><span className="text-sm">{d.rentedVehicles}</span>
                <StatusBadge status="UNDER_MAINTENANCE" /><span className="text-sm">{d.maintenanceVehicles}</span>
              </div>
              <p className="text-xs text-slate-400 mt-3">Open <Link className="link" to="/calendar">Calendar</Link> for day/week/month availability, or <Link className="link" to="/reports">Reports</Link> for revenue by vehicle.</p>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
