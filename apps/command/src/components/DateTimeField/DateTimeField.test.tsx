import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DateTimeField } from '.';

describe('DateTimeField', () => {
  it('shows the value and reports changes as YYYY-MM-DDTHH:mm', () => {
    const onChange = vi.fn();
    render(<DateTimeField label="זמן היעלמות" value="2026-10-03T11:20" onChange={onChange} />);
    const minute = screen.getAllByRole('spinbutton').find((s) => s.getAttribute('aria-valuenow') === '20');
    if (!minute) throw new Error('No minute segment');
    fireEvent.keyDown(minute, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenCalledWith('2026-10-03T11:21');
  });

  it('reads the time left to right: hour first, then minute, so 22:09 is not shown as 09:22', () => {
    render(<DateTimeField label="זמן היעלמות" value="2026-10-03T22:09" onChange={() => {}} />);
    const time = within(screen.getByRole('group', { name: /^שעה,/ }));
    expect(time.getAllByRole('spinbutton').map((s) => s.textContent)).toEqual(['22', '09']);
    expect(screen.getByRole('group', { name: /^שעה,/ })).toHaveAttribute('dir', 'ltr');
  });

  it('has a date field and a time field side by side, each with its own label', () => {
    render(<DateTimeField label="זמן היעלמות" value="2026-10-03T11:20" onChange={() => {}} />);
    expect(screen.getByRole('group', { name: 'זמן היעלמות' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /^תאריך,/ })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /^שעה,/ })).toBeInTheDocument();
  });

  it('reports a value only when both the date and the time are set', () => {
    const onChange = vi.fn();
    render(<DateTimeField label="זמן היעלמות" value="" onChange={onChange} />);
    const date = within(screen.getByRole('group', { name: /^תאריך,/ })).getAllByRole('spinbutton');
    for (const segment of date) fireEvent.keyDown(segment, { key: 'ArrowUp' });
    expect(onChange).not.toHaveBeenCalled();
    const time = within(screen.getByRole('group', { name: /^שעה,/ })).getAllByRole('spinbutton');
    for (const segment of time) fireEvent.keyDown(segment, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/));
  });

  it('keeps the time when the date changes', () => {
    const onChange = vi.fn();
    render(<DateTimeField label="זמן היעלמות" value="2026-10-03T11:20" onChange={onChange} />);
    const day = within(screen.getByRole('group', { name: /^תאריך,/ }))
      .getAllByRole('spinbutton')
      .find((s) => s.getAttribute('aria-valuenow') === '3');
    if (!day) throw new Error('No day segment');
    fireEvent.keyDown(day, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenCalledWith('2026-10-04T11:20');
  });

  it('shows an empty field for an empty value', () => {
    render(<DateTimeField label="זמן היעלמות" value="" onChange={() => {}} />);
    expect(screen.getAllByRole('spinbutton').every((s) => !s.hasAttribute('aria-valuenow'))).toBe(true);
  });

  it('cannot be changed when read only', () => {
    const onChange = vi.fn();
    render(<DateTimeField label="זמן היעלמות" value="2026-10-03T11:20" onChange={onChange} isReadOnly />);
    const minute = screen.getAllByRole('spinbutton').find((s) => s.getAttribute('aria-valuenow') === '20');
    if (!minute) throw new Error('No minute segment');
    fireEvent.keyDown(minute, { key: 'ArrowUp' });
    expect(onChange).not.toHaveBeenCalled();
  });
});
