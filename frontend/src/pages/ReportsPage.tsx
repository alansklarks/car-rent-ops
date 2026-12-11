import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, download, qs } from '../services/api';
import { useToast } from '../store/AppStore';
import { ErrorState, Field, PageHeader, Spinner, StatCard, errorMessage } from '../components/ui';
import { BarChart, ChartCard, DonutChart, HBars, LineChart } from '../components/Charts';
import type { ReportDto, SeriesPoint } from '../types/api';
import { fmtMoney } from '../utils/format';

function startOfMonthInput(): string {
  const d = new Date(); d.setDate(1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00`;
}
function nowInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function toApi(v: string): string { return v.length === 16 ? `${v}:00` : v; }

function mapToSeries(value: unknown): SeriesPoint[] {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value as Record<string, unknown>).map(([label, v]) => ({
    label, value: typeof v === 'number' ? v : Number(v) || 0,
  }));
}

export default function ReportsPage() {
  const toast = useToast();
  const [from, setFrom] = useState(startOfMonthInput());
  const [to, setTo] = useState(nowInput());
  const [exportType, setExportType] = useState('summary');
  const [exporting, setExporting] = useState(false);

  const params = useMemo(() => qs({ from: from ? toApi(from) : null, to: to ? toApi(to) : null }), [from, to]);
  const reportQ = useQuery<ReportDto>({
    queryKey: ['report', params],
    queryFn: () => api.get<ReportDto>(`/api/reports${params}`),
  });
  const settingsQ = useQuery<Record<string, string>>({ queryKey: ['settings'], queryFn: () => api.get<Record<string, string>>('/api/settings') });
  const currency = settingsQ.data?.currency || 'USD';

  const r = reportQ.data;
  const summary = (r?.summary || {}) as Record<string, unknown>;
  const num = (k: string) => {
    const v = summary[k];
    return typeof v === 'number' ? v : Number(v) || 0;
  };
  const byVehicle = mapToSeries(summary.revenueByVehicle);

  const doExport = async (kind: 'csv' | 'xlsx') => {
    setExporting(true);
    try {
      await download(`/api/reports/export.${kind}${qs({ type: exportType })}`, `report-${exportType}.${kind}`);
      toast(`Report exported (${kind.toUpperCase()}).`, 'success');
    } catch (e) { toast(errorMessage(e), 'error'); }
    finally { setExporting(false); }
  };

  return (
    <div>
      <PageHeader title="Reports & analytics" subtitle="Revenue, expenses, fleet utilization and profitability — exportable as CSV/Excel"
        actions={(
          <>
            <button className="btn-secondary" disabled={exporting} onClick={() => doExport('csv')}>Export CSV</button>
            <button className="btn-secondary" disabled={exporting} onClick={() => doExport('xlsx')}>Export XLSX</button>
          </>
        )} />

      <div className="card p-3 mb-4 flex flex-wrap gap-2 items-end">
        <Field label="Period from"><input className="input" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Period to"><input className="input" type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Export dataset">
          <select className="select" value={exportType} onChange={(e) => setExportType(e.target.value)}>
            <option value="summary">Summary</option>
            <option value="rentals">Rentals</option>
            <option value="payments">Payments</option>
            <option value="expenses">Expenses</option>
            <option value="vehicles">Vehicles</option>
          </select>
        </Field>
        <p className="text-xs text-slate-400 pb-2">Monthly series always cover the last 12 months ending at “Period to”.</p>
      </div>

      {reportQ.isLoading ? <Spinner /> : reportQ.isError ? <ErrorState message={errorMessage(reportQ.error)} onRetry={() => reportQ.refetch()} /> : r ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 mb-4">
            <StatCard label="Payments received" value={fmtMoney(num('paymentsReceived'), currency)} />
            <StatCard label="Rental revenue" value={fmtMoney(num('rentalRevenue'), currency)} />
            <StatCard label="Expenses" value={fmtMoney(num('expenses'), currency)} />
            <StatCard label="Net profit" value={fmtMoney(num('netProfit'), currency)} danger={num('netProfit') < 0} />
            <StatCard label="Outstanding" value={fmtMoney(num('outstanding'), currency)} />
            <StatCard label="Maintenance expenses" value={fmtMoney(num('maintenanceExpenses'), currency)} />
            <StatCard label="Rentals in period" value={num('rentalsCount')} />
            <StatCard label="Active / overdue" value={`${num('activeRentals')} / ${num('overdueRentals')}`} danger={num('overdueRentals') > 0} />
            <StatCard label="Cancelled reservations" value={num('cancelledReservations')} />
            <StatCard label="Vehicles (active fleet)" value={num('totalVehicles')} sub={`${num('vehiclesUnderMaintenance')} under maintenance`} />
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <ChartCard title="Monthly revenue (payments received)">
              <BarChart data={r.monthlyRevenue} currency={currency} color="#059669" />
            </ChartCard>
            <ChartCard title="Monthly expenses">
              <BarChart data={r.monthlyExpenses} currency={currency} color="#d97706" />
            </ChartCard>
            <ChartCard title="Revenue trend (line)">
              <LineChart data={r.monthlyRevenue} currency={currency} color="#2563eb" />
            </ChartCard>
            <ChartCard title="Revenue by vehicle category (period)">
              <DonutChart data={r.revenueByCategory} currency={currency} />
            </ChartCard>
            <ChartCard title="Revenue by vehicle (period)">
              <HBars data={byVehicle} currency={currency} />
            </ChartCard>
            <ChartCard title="Vehicle utilization (rentals per 100 days in period)">
              <HBars data={r.utilization} suffix="%" />
            </ChartCard>
          </div>
        </>
      ) : null}
    </div>
  );
}
