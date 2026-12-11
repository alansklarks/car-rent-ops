import React from 'react';
import type { SeriesPoint } from '../types/api';
import { fmtMoney } from '../utils/format';

// Lightweight SVG charts (no external chart library): safest for the JavaFX
// WebView WebKit engine and fully offline. All render server-provided series.

export function BarChart({ data, height = 180, currency, color = '#2563eb' }: {
  data: SeriesPoint[]; height?: number; currency?: string; color?: string;
}) {
  if (!data.length) return <p className="text-sm text-slate-400 py-6 text-center">No data for this period.</p>;
  const max = Math.max(...data.map((d) => Math.abs(d.value)), 0) || 1;
  const w = 640; const h = height; const padL = 8; const padB = 22; const padT = 8;
  const chartH = h - padT - padB;
  const slot = (w - padL * 2) / data.length;
  const barW = Math.max(4, Math.min(36, slot * 0.6));
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Bar chart">
      {data.map((d, i) => {
        const bh = Math.max(1, (Math.abs(d.value) / max) * chartH);
        const x = padL + slot * i + (slot - barW) / 2;
        const y = padT + chartH - bh;
        return (
          <g key={`${d.label}-${i}`}>
            <rect x={x} y={y} width={barW} height={bh} rx={2} fill={color}>
              <title>{`${d.label}: ${currency ? fmtMoney(d.value, currency) : d.value}`}</title>
            </rect>
            <text x={x + barW / 2} y={h - 6} textAnchor="middle" fontSize="10" fill="#94a3b8">{d.label}</text>
          </g>
        );
      })}
      <line x1={padL} y1={padT + chartH} x2={w - padL} y2={padT + chartH} stroke="#cbd5e1" strokeWidth="1" />
    </svg>
  );
}

export function LineChart({ data, height = 180, currency, color = '#059669' }: {
  data: SeriesPoint[]; height?: number; currency?: string; color?: string;
}) {
  if (!data.length) return <p className="text-sm text-slate-400 py-6 text-center">No data for this period.</p>;
  const max = Math.max(...data.map((d) => Math.abs(d.value)), 0) || 1;
  const w = 640; const h = height; const padL = 10; const padR = 10; const padB = 22; const padT = 10;
  const chartH = h - padT - padB;
  const pts = data.map((d, i) => {
    const x = data.length === 1 ? w / 2 : padL + ((w - padL - padR) * i) / (data.length - 1);
    const y = padT + chartH - (Math.abs(d.value) / max) * chartH;
    return { x, y, d };
  });
  const line = pts.map((p) => `${p.x},${p.y}`).join(' ');
  const area = `${padL},${padT + chartH} ${line} ${pts[pts.length - 1].x},${padT + chartH}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Line chart">
      <polygon points={area} fill={color} opacity="0.12" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="3" fill={color}>
            <title>{`${p.d.label}: ${currency ? fmtMoney(p.d.value, currency) : p.d.value}`}</title>
          </circle>
          <text x={p.x} y={h - 6} textAnchor="middle" fontSize="10" fill="#94a3b8">{p.d.label}</text>
        </g>
      ))}
      <line x1={padL} y1={padT + chartH} x2={w - padR} y2={padT + chartH} stroke="#cbd5e1" strokeWidth="1" />
    </svg>
  );
}

const PALETTE = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#ea580c', '#64748b', '#0d9488'];

export function DonutChart({ data, currency }: { data: SeriesPoint[]; currency?: string }) {
  const total = data.reduce((s, d) => s + Math.max(0, d.value), 0);
  if (!data.length || total <= 0) return <p className="text-sm text-slate-400 py-6 text-center">No data for this period.</p>;
  const cx = 80; const cy = 80; const r = 62; const inner = 34;
  let angle = -Math.PI / 2;
  const slices = data.map((d, i) => {
    const frac = Math.max(0, d.value) / total;
    const a0 = angle; const a1 = angle + frac * Math.PI * 2; angle = a1;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const x0 = cx + r * Math.cos(a0); const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1); const y1 = cy + r * Math.sin(a1);
    const ix0 = cx + inner * Math.cos(a1); const iy0 = cy + inner * Math.sin(a1);
    const ix1 = cx + inner * Math.cos(a0); const iy1 = cy + inner * Math.sin(a0);
    const path = frac >= 0.999
      ? `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} Z M ${cx - inner} ${cy} A ${inner} ${inner} 0 1 0 ${cx + inner} ${cy} A ${inner} ${inner} 0 1 0 ${cx - inner} ${cy} Z`
      : `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1} L ${ix0} ${iy0} A ${inner} ${inner} 0 ${large} 0 ${ix1} ${iy1} Z`;
    return { d, path, color: PALETTE[i % PALETTE.length], frac };
  });
  return (
    <div className="flex flex-wrap items-center gap-4">
      <svg viewBox="0 0 160 160" className="w-40 h-40 shrink-0" role="img" aria-label="Donut chart">
        {slices.map((s, i) => (
          <path key={i} d={s.path} fill={s.color} stroke="#ffffff" strokeWidth="1">
            <title>{`${s.d.label}: ${currency ? fmtMoney(s.d.value, currency) : s.d.value} (${(s.frac * 100).toFixed(1)}%)`}</title>
          </path>
        ))}
      </svg>
      <ul className="text-sm space-y-1 min-w-[160px]">
        {slices.map((s, i) => (
          <li key={i} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <span className="inline-block w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: s.color }} />
            <span className="flex-1">{s.d.label}</span>
            <span className="font-medium">{currency ? fmtMoney(s.d.value, currency) : s.d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HBars({ data, currency, suffix }: { data: SeriesPoint[]; currency?: string; suffix?: string }) {
  if (!data.length) return <p className="text-sm text-slate-400 py-4 text-center">No data for this period.</p>;
  const max = Math.max(...data.map((d) => Math.abs(d.value)), 0) || 1;
  return (
    <ul className="space-y-2">
      {data.map((d, i) => (
        <li key={`${d.label}-${i}`} className="text-sm">
          <div className="flex justify-between text-slate-600 dark:text-slate-300">
            <span>{d.label}</span>
            <span className="font-medium">{currency ? fmtMoney(d.value, currency) : `${d.value}${suffix || ''}`}</span>
          </div>
          <div className="h-2.5 rounded bg-slate-200 dark:bg-slate-700 mt-1">
            <div className="h-2.5 rounded bg-brand-500" style={{ width: `${Math.max(1, (Math.abs(d.value) / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">{title}</h3>
      {children}
    </div>
  );
}
