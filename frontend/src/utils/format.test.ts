import { describe, expect, it } from 'vitest';
import { addDaysISO, daysFromNow, fmtDateShort, fmtMoney, fromDateTimeInputValue, humanize, numOrNull, parseISODate, toDateTimeInputValue, toISODate, todayISO } from './format';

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

  it('parses ISO dates without UTC-midnight shifts', () => {
    const d = parseISODate('2026-12-12');
    expect(d?.getFullYear()).toBe(2026);
    expect(d?.getMonth()).toBe(11);
    expect(d?.getDate()).toBe(12);
    expect(parseISODate('2026-02-30')).toBeNull();
    expect(parseISODate('')).toBeNull();
    expect(parseISODate(null)).toBeNull();
    expect(toISODate(parseISODate('2026-01-05') as Date)).toBe('2026-01-05');
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(addDaysISO('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
    expect(fmtDateShort('2026-12-12')).toBe('12 Dec 2026');
  });

  it('parses optional numbers', () => {
    expect(numOrNull('')).toBeNull();
    expect(numOrNull('abc')).toBeNull();
    expect(numOrNull('42.5')).toBe(42.5);
  });
});
