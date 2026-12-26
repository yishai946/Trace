import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { I18nProvider } from 'react-aria-components';
import { describe, expect, it, vi } from 'vitest';
import { DateTimeField } from '.';

function Controlled({ initial, onChange }: { initial: string; onChange: (value: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <DateTimeField
      label="זמן היעלמות"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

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

  it('reads the date left to right as day, month, year', () => {
    render(
      <I18nProvider locale="he-IL">
        <DateTimeField label="זמן היעלמות" value="2026-10-03T22:09" onChange={() => {}} />
      </I18nProvider>,
    );
    const date = within(screen.getByRole('group', { name: /^תאריך,/ }));
    expect(date.getAllByRole('spinbutton').map((s) => s.textContent)).toEqual(['03', '10', '2026']);
    expect(screen.getByRole('group', { name: /^תאריך,/ }).textContent).toContain('03/10/2026');
    expect(date.getAllByRole('spinbutton')[0]?.closest('[dir]')).toHaveAttribute('dir', 'ltr');
  });

  it('links the error message to every part of the value, so it is read with the field', () => {
    render(
      <DateTimeField label="זמן היעלמות" value="2026-10-03T22:09" onChange={() => {}} isInvalid errorMessage="שגיאה" />,
    );
    for (const part of screen.getAllByRole('spinbutton')) expect(part).toHaveAccessibleDescription(/שגיאה/);
  });

  it('reports a date without a time when half values are kept, and empties on an empty value', () => {
    const onChange = vi.fn();
    const field = (value: string) => <DateTimeField label="זמן היעלמות" value={value} onChange={onChange} keepHalf />;
    const { rerender } = render(field(''));
    const date = within(screen.getByRole('group', { name: /^תאריך,/ }));
    for (const part of date.getAllByRole('spinbutton')) fireEvent.keyDown(part, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}T$/));

    rerender(field('T11:20'));
    for (const part of date.getAllByRole('spinbutton')) expect(part).not.toHaveAttribute('aria-valuenow');
    rerender(field(''));
    for (const part of screen.getAllByRole('spinbutton')) expect(part).not.toHaveAttribute('aria-valuenow');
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

  const typeInto = (segment: HTMLElement, text: string) => {
    for (const ch of text)
      fireEvent(
        segment,
        new InputEvent('beforeinput', { data: ch, inputType: 'insertText', bubbles: true, cancelable: true }),
      );
  };
  const timeSegments = () => within(screen.getByRole('group', { name: /^שעה,/ })).getAllByRole('spinbutton');

  it('typing two digits in the hour replaces it and moves on to the minutes', () => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-10-03T11:20" onChange={onChange} />);
    const [hour] = timeSegments();
    if (!hour) throw new Error('No hour segment');
    fireEvent.focus(hour);
    typeInto(hour, '23');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-03T23:20');
    typeInto(timeSegments()[1] as HTMLElement, '45');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-03T23:45');
  });

  const erase = (name: string | RegExp, index: number, times: number) => {
    const segment = within(screen.getByRole('group', { name })).getAllByRole('spinbutton')[index] as HTMLElement;
    fireEvent.focus(segment);
    for (let i = 0; i < times; i += 1) fireEvent.keyDown(segment, { key: 'Backspace' });
  };

  it.each([
    ['the hour', /^שעה,/, 0, 2],
    ['the minutes', /^שעה,/, 1, 2],
    ['the year', /^תאריך,/, 2, 4],
    ['one digit of the year', /^תאריך,/, 2, 1],
  ])('reports no value once %s is erased', (_, name, index, times) => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-10-03T11:30" onChange={onChange} />);
    erase(name, index, times);
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('reports the value again when the erased segment is typed back', () => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-10-03T11:30" onChange={onChange} />);
    erase(/^שעה,/, 0, 2);
    typeInto(timeSegments()[0] as HTMLElement, '11');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-03T11:30');
  });

  it('does not bring an erased hour back when a minute is picked from the list', () => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-10-03T11:30" onChange={onChange} />);
    erase(/^שעה,/, 0, 2);
    fireEvent.click(screen.getByRole('button', { name: 'בחירת שעה' }));
    fireEvent.click(within(screen.getByRole('listbox', { name: 'דקות' })).getByRole('option', { name: '45' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-10-03T00:45');
  });

  it('keeps a partly typed date as half filled, so it is refused and not dropped', () => {
    const onChange = vi.fn();
    render(<DateTimeField label="זמן היעלמות" value="" onChange={onChange} keepHalf />);
    const [day] = within(screen.getByRole('group', { name: /^תאריך,/ })).getAllByRole('spinbutton');
    fireEvent.keyDown(day as HTMLElement, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith('T');
  });

  it('opens a list of hours and minutes and sets the time from it', () => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-10-03T11:20" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'בחירת שעה' }));
    fireEvent.click(within(screen.getByRole('listbox', { name: 'שעות' })).getByRole('option', { name: '14' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-10-03T14:20');
    fireEvent.click(within(screen.getByRole('listbox', { name: 'דקות' })).getByRole('option', { name: '35' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-10-03T14:35');
  });

  it('has no time picker button when read only', () => {
    render(<DateTimeField label="זמן היעלמות" value="2026-10-03T11:20" onChange={() => {}} isReadOnly />);
    expect(screen.queryByRole('button', { name: 'בחירת שעה' })).not.toBeInTheDocument();
  });

  describe('split into a date field and a time field, each labelled (mission details)', () => {
    it('labels each part on its own, with no shared label', () => {
      render(<DateTimeField label="תאריך היעלמות" timeLabel="שעה" value="2026-10-03T11:20" onChange={() => {}} />);
      expect(screen.getByText('תאריך היעלמות')).toBeVisible();
      expect(screen.getByText('שעה')).toBeVisible();
      expect(screen.getByRole('group', { name: 'תאריך היעלמות' })).toBeInTheDocument();
      expect(screen.getByRole('group', { name: 'שעה' })).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: /^תאריך,/ })).not.toBeInTheDocument();
    });

    it('still reports the joined value', () => {
      const onChange = vi.fn();
      render(<DateTimeField label="תאריך היעלמות" timeLabel="שעה" value="2026-10-03T11:20" onChange={onChange} />);
      const minute = within(screen.getByRole('group', { name: 'שעה' }))
        .getAllByRole('spinbutton')
        .find((s) => s.getAttribute('aria-valuenow') === '20');
      if (!minute) throw new Error('No minute segment');
      fireEvent.keyDown(minute, { key: 'ArrowUp' });
      expect(onChange).toHaveBeenCalledWith('2026-10-03T11:21');
    });
  });
});
