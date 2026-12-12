import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { fmtDateShort, parseISODate, toISODate, todayISO } from '../utils/format';

function cx(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const NAV_BTN =
  'flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

interface Cell { iso: string; day: number; selected: boolean; isToday: boolean; disabled: boolean }

function buildCells(viewMonth: Date, valueIso: string, min?: string, max?: string): Array<Cell | null> {
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;
  const today = toISODate(new Date());
  return Array.from({ length: total }, (_, i) => {
    const day = i - offset + 1;
    if (day < 1 || day > daysInMonth) return null;
    const iso = toISODate(new Date(year, month, day, 12));
    return {
      iso,
      day,
      selected: iso === valueIso,
      isToday: iso === today,
      disabled: Boolean((min && iso < min) || (max && iso > max)),
    };
  });
}

/**
 * Shared open/close plumbing for the pickers below: outside-click and
 * Escape close only the calendar (Escape stops propagation so the enclosing
 * Modal's Escape-to-close — registered on `window`, see ui.tsx — does not
 * also close the whole dialog).
 */
function usePickerOpen() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return { open, setOpen, containerRef, buttonRef };
}

function CalendarGrid({ cells, onPick }: { cells: Array<Cell | null>; onPick: (iso: string) => void }) {
  return (
    <div className="mt-1 grid grid-cols-7 gap-1">
      {cells.map((c, i) =>
        c === null ? (
          <span key={`empty-${i}`} />
        ) : (
          <button
            key={c.iso}
            type="button"
            disabled={c.disabled}
            aria-label={fmtDateShort(c.iso)}
            aria-selected={c.selected}
            onClick={() => onPick(c.iso)}
            className={cx(
              'flex h-8 w-8 items-center justify-center rounded-md text-sm transition-colors',
              c.selected
                ? 'bg-blue-600 font-semibold text-white hover:bg-blue-600'
                : 'text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent dark:text-slate-200 dark:hover:bg-slate-800 dark:disabled:hover:bg-transparent',
              c.isToday && !c.selected && 'font-semibold ring-1 ring-blue-500',
            )}
          >
            {c.day}
          </button>
        ),
      )}
    </div>
  );
}

function MonthHeader({ viewMonth, onShift }: { viewMonth: Date; onShift: (delta: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <button type="button" className={NAV_BTN} aria-label="Previous month" onClick={() => onShift(-1)}>
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="text-sm font-medium">
        {viewMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
      </span>
      <button type="button" className={NAV_BTN} aria-label="Next month" onClick={() => onShift(1)}>
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

const POPUP_CLASS =
  'absolute left-0 top-full z-40 mt-1 w-[284px] rounded-lg border border-slate-300 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900';

const TRIGGER_CLASS =
  'flex h-9 w-full items-center justify-between rounded-md border border-slate-300 bg-white px-3 py-1 text-left text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900';

interface DatePickerProps {
  /** Selected date as YYYY-MM-DD ('' when none). */
  value: string;
  onChange: (isoDate: string) => void;
  /** Inclusive bounds as YYYY-MM-DD; days outside are disabled. */
  min?: string;
  max?: string;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * Input-styled field with a built-in calendar datepicker popup.
 *
 * A custom picker is used instead of `<input type="date">` because the
 * desktop app renders inside a JavaFX WebView, where native date inputs
 * have no calendar popup. Clicking the field opens a month calendar with
 * previous/next navigation; selecting a day sets the value as YYYY-MM-DD.
 * (Copied from hotel-ops' DatePicker.)
 */
export default function DatePicker({ value, onChange, min, max, placeholder = 'DD/MM/YYYY', disabled }: DatePickerProps) {
  const { open, setOpen, containerRef, buttonRef } = usePickerOpen();
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const d = parseISODate(value) ?? new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1, 12);
  });

  const cells = useMemo(() => buildCells(viewMonth, value, min, max), [viewMonth, value, min, max]);
  const shiftMonth = (delta: number) =>
    setViewMonth((v) => new Date(v.getFullYear(), v.getMonth() + delta, 1, 12));

  const openPicker = () => {
    const d = parseISODate(value) ?? new Date();
    setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1, 12));
    setOpen(true);
  };

  const pick = (iso: string) => {
    onChange(iso);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const clear = () => {
    onChange('');
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Open calendar"
        onClick={() => (open ? setOpen(false) : openPicker())}
        className={cx(TRIGGER_CLASS, value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400')}
      >
        <span>{value ? fmtDateShort(value) : placeholder}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div role="dialog" aria-label="Choose date" className={POPUP_CLASS}>
          <MonthHeader viewMonth={viewMonth} onShift={shiftMonth} />

          <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400">
            {WEEKDAYS.map((d) => <span key={d}>{d}</span>)}
          </div>

          <CalendarGrid cells={cells} onPick={pick} />

          {value && (
            <div className="mt-2 flex justify-end border-t border-slate-200 pt-2 dark:border-slate-800">
              <button type="button" onClick={clear} className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100">
                Clear date
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface DateTimePickerProps {
  /** Selected date-time as YYYY-MM-DDTHH:mm ('' when none) — the same shape
   *  `<input type="datetime-local">` produced, so existing state and
   *  `fromDateTimeInputValue` conversions keep working unchanged. */
  value: string;
  onChange: (isoDateTime: string) => void;
  /** Inclusive lower bound as YYYY-MM-DD; earlier days are disabled. An
   *  upper bound is not offered (return times are validated as a whole). */
  min?: string;
  placeholder?: string;
  disabled?: boolean;
}

function nowTime(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * DateTime variant of the picker above, for the fields that carry a time
 * of day (pickup/return, paid-at, …): the same calendar popup plus
 * hour/minute selects. Picking a day keeps the current time (or the
 * current time of day when none was set) and leaves the popup open so
 * the time can be adjusted; "Done", Escape, or an outside click closes.
 */
export function DateTimePicker({ value, onChange, min, placeholder = 'DD/MM/YYYY, HH:mm', disabled }: DateTimePickerProps) {
  const { open, setOpen, containerRef, buttonRef } = usePickerOpen();
  const [datePart = '', timePart = ''] = value ? value.split('T') : [];
  const time = timePart.slice(0, 5);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const d = parseISODate(datePart) ?? new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1, 12);
  });

  const cells = useMemo(() => buildCells(viewMonth, datePart, min), [viewMonth, datePart, min]);
  const shiftMonth = (delta: number) =>
    setViewMonth((v) => new Date(v.getFullYear(), v.getMonth() + delta, 1, 12));

  const openPicker = () => {
    const d = parseISODate(datePart) ?? new Date();
    setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1, 12));
    setOpen(true);
  };

  const pickDay = (iso: string) => onChange(`${iso}T${time || nowTime()}`);

  const setTime = (hh: string, mm: string) => onChange(`${datePart || todayISO()}T${hh}:${mm}`);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  const clear = () => {
    onChange('');
    setOpen(false);
    buttonRef.current?.focus();
  };

  const display = value
    ? `${fmtDateShort(datePart)}${time ? `, ${time}` : ''}`
    : placeholder;
  const [hour = '10', minute = '00'] = (time || '10:00').split(':');

  const timeSelect =
    'h-8 rounded-md border border-slate-300 bg-white px-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-900';

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Open calendar"
        onClick={() => (open ? setOpen(false) : openPicker())}
        className={cx(TRIGGER_CLASS, value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400')}
      >
        <span>{display}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div role="dialog" aria-label="Choose date and time" className={POPUP_CLASS}>
          <MonthHeader viewMonth={viewMonth} onShift={shiftMonth} />

          <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400">
            {WEEKDAYS.map((d) => <span key={d}>{d}</span>)}
          </div>

          <CalendarGrid cells={cells} onPick={pickDay} />

          <div className="mt-3 flex items-center gap-1.5 border-t border-slate-200 pt-2.5 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Time</span>
            <select
              className={cx(timeSelect, 'ml-auto')}
              value={hour}
              aria-label="Hour"
              onChange={(e) => setTime(e.target.value, minute)}
            >
              {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
            <span className="text-slate-400" aria-hidden>:</span>
            <select
              className={timeSelect}
              value={minute}
              aria-label="Minute"
              onChange={(e) => setTime(hour, e.target.value)}
            >
              {Array.from({ length: 60 }, (_, m) => String(m).padStart(2, '0')).map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 dark:border-slate-800">
            {value ? (
              <button type="button" onClick={clear} className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100">
                Clear date
              </button>
            ) : <span />}
            <button type="button" onClick={close} className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
