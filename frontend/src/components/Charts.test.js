import { jsx as _jsx } from "react/jsx-runtime";
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { BarChart, DonutChart, HBars } from './Charts';
import { StatusBadge } from './ui';
describe('charts (WebView-safe SVG)', () => {
    it('renders bar chart labels', () => {
        const { container } = render(_jsx(BarChart, { data: [{ label: '2026-01', value: 100 }, { label: '2026-02', value: 200 }] }));
        expect(container.textContent).toContain('2026-01');
        expect(container.textContent).toContain('2026-02');
        expect(container.querySelectorAll('rect').length).toBeGreaterThanOrEqual(2);
    });
    it('renders empty state for no data', () => {
        const { container } = render(_jsx(HBars, { data: [] }));
        expect(container.textContent).toContain('No data');
    });
    it('renders donut legend', () => {
        const { container } = render(_jsx(DonutChart, { data: [{ label: 'SUV', value: 50 }, { label: 'Sedan', value: 50 }] }));
        expect(container.textContent).toContain('SUV');
        expect(container.textContent).toContain('Sedan');
    });
});
describe('StatusBadge', () => {
    it('humanizes status text', () => {
        const { container } = render(_jsx(StatusBadge, { status: "UNDER_MAINTENANCE" }));
        expect(container.textContent).toBe('Under Maintenance');
    });
});
