var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, download, qs } from '../services/api';
import { useToast } from '../store/AppStore';
import { ErrorState, Field, PageHeader, Spinner, StatCard, errorMessage } from '../components/ui';
import { BarChart, ChartCard, DonutChart, HBars, LineChart } from '../components/Charts';
import { fmtMoney } from '../utils/format';
function startOfMonthInput() {
    const d = new Date();
    d.setDate(1);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00`;
}
function nowInput() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function toApi(v) { return v.length === 16 ? `${v}:00` : v; }
function mapToSeries(value) {
    if (!value || typeof value !== 'object')
        return [];
    return Object.entries(value).map(([label, v]) => ({
        label, value: typeof v === 'number' ? v : Number(v) || 0,
    }));
}
export default function ReportsPage() {
    var _a;
    const toast = useToast();
    const [from, setFrom] = useState(startOfMonthInput());
    const [to, setTo] = useState(nowInput());
    const [exportType, setExportType] = useState('summary');
    const [exporting, setExporting] = useState(false);
    const params = useMemo(() => qs({ from: from ? toApi(from) : null, to: to ? toApi(to) : null }), [from, to]);
    const reportQ = useQuery({
        queryKey: ['report', params],
        queryFn: () => api.get(`/api/reports${params}`),
    });
    const settingsQ = useQuery({ queryKey: ['settings'], queryFn: () => api.get('/api/settings') });
    const currency = ((_a = settingsQ.data) === null || _a === void 0 ? void 0 : _a.currency) || 'USD';
    const r = reportQ.data;
    const summary = ((r === null || r === void 0 ? void 0 : r.summary) || {});
    const num = (k) => {
        const v = summary[k];
        return typeof v === 'number' ? v : Number(v) || 0;
    };
    const byVehicle = mapToSeries(summary.revenueByVehicle);
    const doExport = (kind) => __awaiter(this, void 0, void 0, function* () {
        setExporting(true);
        try {
            yield download(`/api/reports/export.${kind}${qs({ type: exportType })}`, `report-${exportType}.${kind}`);
            toast(`Report exported (${kind.toUpperCase()}).`, 'success');
        }
        catch (e) {
            toast(errorMessage(e), 'error');
        }
        finally {
            setExporting(false);
        }
    });
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "Reports & analytics", subtitle: "Revenue, expenses, fleet utilization and profitability \u2014 exportable as CSV/Excel", actions: (_jsxs(_Fragment, { children: [_jsx("button", { className: "btn-secondary", disabled: exporting, onClick: () => doExport('csv'), children: "Export CSV" }), _jsx("button", { className: "btn-secondary", disabled: exporting, onClick: () => doExport('xlsx'), children: "Export XLSX" })] })) }), _jsxs("div", { className: "card p-3 mb-4 flex flex-wrap gap-2 items-end", children: [_jsx(Field, { label: "Period from", children: _jsx("input", { className: "input", type: "datetime-local", value: from, onChange: (e) => setFrom(e.target.value) }) }), _jsx(Field, { label: "Period to", children: _jsx("input", { className: "input", type: "datetime-local", value: to, onChange: (e) => setTo(e.target.value) }) }), _jsx(Field, { label: "Export dataset", children: _jsxs("select", { className: "select", value: exportType, onChange: (e) => setExportType(e.target.value), children: [_jsx("option", { value: "summary", children: "Summary" }), _jsx("option", { value: "rentals", children: "Rentals" }), _jsx("option", { value: "payments", children: "Payments" }), _jsx("option", { value: "expenses", children: "Expenses" }), _jsx("option", { value: "vehicles", children: "Vehicles" })] }) }), _jsx("p", { className: "text-xs text-slate-400 pb-2", children: "Monthly series always cover the last 12 months ending at \u201CPeriod to\u201D." })] }), reportQ.isLoading ? _jsx(Spinner, {}) : reportQ.isError ? _jsx(ErrorState, { message: errorMessage(reportQ.error), onRetry: () => reportQ.refetch() }) : r ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 mb-4", children: [_jsx(StatCard, { label: "Payments received", value: fmtMoney(num('paymentsReceived'), currency) }), _jsx(StatCard, { label: "Rental revenue", value: fmtMoney(num('rentalRevenue'), currency) }), _jsx(StatCard, { label: "Expenses", value: fmtMoney(num('expenses'), currency) }), _jsx(StatCard, { label: "Net profit", value: fmtMoney(num('netProfit'), currency), danger: num('netProfit') < 0 }), _jsx(StatCard, { label: "Outstanding", value: fmtMoney(num('outstanding'), currency) }), _jsx(StatCard, { label: "Maintenance expenses", value: fmtMoney(num('maintenanceExpenses'), currency) }), _jsx(StatCard, { label: "Rentals in period", value: num('rentalsCount') }), _jsx(StatCard, { label: "Active / overdue", value: `${num('activeRentals')} / ${num('overdueRentals')}`, danger: num('overdueRentals') > 0 }), _jsx(StatCard, { label: "Cancelled reservations", value: num('cancelledReservations') }), _jsx(StatCard, { label: "Vehicles (active fleet)", value: num('totalVehicles'), sub: `${num('vehiclesUnderMaintenance')} under maintenance` })] }), _jsxs("div", { className: "grid lg:grid-cols-2 gap-4", children: [_jsx(ChartCard, { title: "Monthly revenue (payments received)", children: _jsx(BarChart, { data: r.monthlyRevenue, currency: currency, color: "#059669" }) }), _jsx(ChartCard, { title: "Monthly expenses", children: _jsx(BarChart, { data: r.monthlyExpenses, currency: currency, color: "#d97706" }) }), _jsx(ChartCard, { title: "Revenue trend (line)", children: _jsx(LineChart, { data: r.monthlyRevenue, currency: currency, color: "#2563eb" }) }), _jsx(ChartCard, { title: "Revenue by vehicle category (period)", children: _jsx(DonutChart, { data: r.revenueByCategory, currency: currency }) }), _jsx(ChartCard, { title: "Revenue by vehicle (period)", children: _jsx(HBars, { data: byVehicle, currency: currency }) }), _jsx(ChartCard, { title: "Vehicle utilization (rentals per 100 days in period)", children: _jsx(HBars, { data: r.utilization, suffix: "%" }) })] })] })) : null] }));
}
