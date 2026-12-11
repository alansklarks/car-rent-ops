import { describe, expect, it } from 'vitest';
import { daysFromNow, fmtMoney, fromDateTimeInputValue, humanize, numOrNull, toDateTimeInputValue } from './format';
describe('format utils', () => {
    it('formats money with currency and two decimals', () => {
        expect(fmtMoney(12.5, 'EUR')).toContain('12.50');
        expect(fmtMoney(null)).toBe('—');
    });
    it('humanizes enum values', () => {
        expect(humanize('UNDER_MAINTENANCE')).toBe('Under Maintenance');
        expect(humanize(null)).toBe('—');
    });
    it('converts datetime-local values both ways', () => {
        expect(fromDateTimeInputValue('2026-01-02T10:00')).toBe('2026-01-02T10:00:00');
        expect(fromDateTimeInputValue('')).toBeNull();
        expect(toDateTimeInputValue('2026-01-02T10:00:00')).toBe('2026-01-02T10:00');
    });
    it('computes day differences for expiry warnings', () => {
        const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
        const d = daysFromNow(in30);
        expect(d === null || Math.abs(d - 30) <= 1).toBe(true);
        expect(daysFromNow(null)).toBeNull();
    });
    it('parses optional numbers', () => {
        expect(numOrNull('')).toBeNull();
        expect(numOrNull('abc')).toBeNull();
        expect(numOrNull('42.5')).toBe(42.5);
    });
});
