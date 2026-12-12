import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import DatePicker, { DateTimePicker } from './DatePicker';
import { Modal } from './ui';

describe('DatePicker', () => {
  it('shows the selected date and picks a day from the calendar', () => {
    const onChange = vi.fn();
    render(<DatePicker value="2026-01-15" onChange={onChange} />);
    expect(screen.getByLabelText('Open calendar').textContent).toContain('15 Jan 2026');

    fireEvent.click(screen.getByLabelText('Open calendar'));
    expect(screen.getByRole('dialog', { name: 'Choose date' })).toBeTruthy();

    fireEvent.click(screen.getByLabelText('20 Jan 2026'));
    expect(onChange).toHaveBeenCalledWith('2026-01-20');
    expect(screen.queryByRole('dialog', { name: 'Choose date' })).toBeNull();
  });

  it('disables days before min and clears the value', () => {
    const onChange = vi.fn();
    render(<DatePicker value="2026-01-15" min="2026-01-10" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Open calendar'));

    expect((screen.getByLabelText('09 Jan 2026') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText('10 Jan 2026') as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(screen.getByText('Clear date'));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('shows month navigation', () => {
    render(<DatePicker value="2026-01-15" onChange={() => undefined} />);
    fireEvent.click(screen.getByLabelText('Open calendar'));
    fireEvent.click(screen.getByLabelText('Next month'));
    expect(screen.getByLabelText('01 Feb 2026')).toBeTruthy();
  });
});

describe('DateTimePicker', () => {
  it('preserves the time when picking a day and stays open for time edits', () => {
    function Harness() {
      const [v, setV] = React.useState('2026-01-15T10:30');
      return (
        <>
          <DateTimePicker value={v} onChange={setV} />
          <output>{v}</output>
        </>
      );
    }
    render(<Harness />);
    expect(screen.getByLabelText('Open calendar').textContent).toContain('15 Jan 2026, 10:30');

    fireEvent.click(screen.getByLabelText('Open calendar'));
    fireEvent.click(screen.getByLabelText('20 Jan 2026'));
    expect(screen.getByText('2026-01-20T10:30')).toBeTruthy();
    // Popup stays open so the time can be adjusted before Done.
    expect(screen.getByRole('dialog', { name: 'Choose date and time' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Hour'), { target: { value: '09' } });
    expect(screen.getByText('2026-01-20T09:30')).toBeTruthy();

    fireEvent.click(screen.getByText('Done'));
    expect(screen.queryByRole('dialog', { name: 'Choose date and time' })).toBeNull();
  });

  it('defaults the time when picking a day with no prior value', () => {
    const onChange = vi.fn();
    render(<DateTimePicker value="" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Open calendar'));
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const label = today.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    fireEvent.click(screen.getByLabelText(label));
    expect(onChange.mock.calls[onChange.mock.calls.length - 1]?.[0]).toMatch(new RegExp(`^${iso}T\\d{2}:\\d{2}$`));
  });

  it('disables earlier days with min', () => {
    render(<DateTimePicker value="2026-01-15T10:00" min="2026-01-10" onChange={() => undefined} />);
    fireEvent.click(screen.getByLabelText('Open calendar'));
    expect((screen.getByLabelText('09 Jan 2026') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText('10 Jan 2026') as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('DatePicker inside Modal', () => {
  it('Escape closes only the calendar, not the dialog', () => {
    render(
      <Modal open title="Test dialog" onClose={() => undefined}>
        <DatePicker value="2026-01-15" onChange={() => undefined} />
      </Modal>,
    );
    fireEvent.click(screen.getByLabelText('Open calendar'));
    expect(screen.getByRole('dialog', { name: 'Choose date' })).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Choose date' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Test dialog' })).toBeTruthy();
  });
});
