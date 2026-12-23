import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SafetyAlert } from '.';
import type { SafetyWarning } from '../safetyWarnings';

const dana: SafetyWarning = {
  key: 'outside:4',
  title: 'מחפש מחוץ לפוליגון',
  participantId: '00000000-0000-4000-8000-000000000004',
  callsign: 4,
  name: 'דנה כהן',
  message: 'מחוץ לואדי צפוני, 80 מ׳ מהגבול',
  since: '2026-10-03T13:55:00.000Z',
};
const coverage: SafetyWarning = {
  key: 'coverage:a:80',
  title: 'כיסוי פוליגון',
  participantId: null,
  callsign: null,
  name: 'ואדי צפוני',
  message: 'הכיסוי עבר 80%',
  since: null,
};
const name = 'אזהרה: מחפש מחוץ לפוליגון';

describe('SafetyAlert', () => {
  it('has a compact form for the phone', () => {
    render(<SafetyAlert compact warnings={[dana]} onOpen={vi.fn()} />);
    expect(screen.getByRole('alert', { name })).toHaveAttribute('data-compact', 'true');
  });

  it('shows nothing without a warning', () => {
    const { container } = render(<SafetyAlert warnings={[]} onOpen={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says who, what and since when', () => {
    render(<SafetyAlert warnings={[dana]} onOpen={vi.fn()} />);
    const alert = screen.getByRole('alert', { name });
    expect(within(alert).getByText('אזהרה')).toBeTruthy();
    expect(within(alert).getByText('04')).toBeTruthy();
    expect(alert.textContent).toContain('דנה כהן מחוץ לואדי צפוני, 80 מ׳ מהגבול, מאז');
    expect(within(alert).getByText('16:55')).toBeTruthy();
  });

  it('counts the warnings, opens the shown searcher and moves to the next', () => {
    const onOpen = vi.fn();
    render(<SafetyAlert warnings={[dana, coverage]} onOpen={onOpen} />);
    expect(screen.getByText('אזהרה · 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(onOpen).toHaveBeenCalledWith(dana.participantId);
    fireEvent.click(screen.getByRole('button', { name: 'הבא' }));
    expect(screen.getByRole('alert', { name: 'אזהרה: כיסוי פוליגון' })).toBeTruthy();
  });

  it('lets the commander close any warning and keeps it in the active list', () => {
    const onOpen = vi.fn();
    const { unmount } = render(<SafetyAlert warnings={[dana]} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'סגור אזהרה' }));
    expect(screen.queryByRole('alert')).toBeNull();
    unmount();
    render(<SafetyAlert warnings={[dana]} onOpen={onOpen} />);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'אזהרות פעילות · 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'פתח את דנה כהן' }));
    expect(onOpen).toHaveBeenCalledWith(dana.participantId);
  });

  it('closes a Coverage warning and drops it from the list when its condition is over', () => {
    const { rerender } = render(<SafetyAlert warnings={[coverage]} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'סגור אזהרה' }));
    expect(screen.getByRole('button', { name: 'אזהרות פעילות · 1' })).toBeTruthy();
    rerender(<SafetyAlert warnings={[]} onOpen={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /אזהרות פעילות/ })).toBeNull();
  });

  it('pops up again when the same searcher goes out in a new event', () => {
    render(<SafetyAlert warnings={[{ ...dana, since: '2026-10-03T15:00:00.000Z' }]} onOpen={vi.fn()} />);
    expect(screen.getByRole('alert', { name })).toBeTruthy();
  });

  it('pops up again when a Coverage condition ends and comes back', () => {
    const again = { ...coverage, key: 'coverage:b:90', name: 'ואדי דרומי' };
    const { rerender } = render(<SafetyAlert warnings={[again]} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'סגור אזהרה' }));
    rerender(<SafetyAlert warnings={[]} onOpen={vi.fn()} />);
    rerender(<SafetyAlert warnings={[again]} onOpen={vi.fn()} />);
    expect(screen.getByRole('alert', { name: 'אזהרה: כיסוי פוליגון' })).toBeTruthy();
  });
});

describe('SafetyAlert on the phone with closed warnings', () => {
  it('counts every warning on the banner and opens the whole list from it, with no second chip', () => {
    const onOpen = vi.fn();
    render(<SafetyAlert compact warnings={[dana, coverage]} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'סגור אזהרה' }));
    expect(screen.queryByRole('button', { name: 'אזהרות פעילות · 2', expanded: false })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'אזהרות פעילות' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'אזהרות פעילות · 2' }));
    expect(screen.getByText('מחוץ לואדי צפוני', { exact: false })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^פתח את/ }).length).toBeGreaterThan(0);
  });
});
