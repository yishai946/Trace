import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SightingsPage, type SightingsPageProps } from '.';
import { lkps, mission, sightingA, sightingB } from '../../mission/fixtures';

function renderPage(props: Partial<SightingsPageProps> = {}) {
  const onAdd = vi.fn();
  const onDecide = vi.fn();
  const onRetry = vi.fn();
  render(
    <SightingsPage
      mission={mission}
      sightings={[sightingA, sightingB]}
      lkps={lkps}
      loading={false}
      loadFailed={false}
      onRetry={onRetry}
      ended={false}
      canAdd
      onAdd={onAdd}
      onDecide={onDecide}
      busy={false}
      error={null}
      {...props}
    />,
  );
  return { onAdd, onDecide, onRetry };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-03T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('SightingsPage', () => {
  it('shows the current LKP and the sightings, without the rally point', () => {
    renderPage();
    expect(screen.getByRole('region', { name: 'נראה לאחרונה נוכחי' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'תצפיות' }).querySelectorAll('li')).toHaveLength(2);
    expect(screen.queryByRole('region', { name: 'נקודת כינוס' })).toBeNull();
  });

  it('centers the map on the current LKP, only where the page can do it', () => {
    const onShowLkp = vi.fn();
    renderPage({ onShowLkp });
    fireEvent.click(screen.getByRole('button', { name: 'מקד במפה' }));
    expect(onShowLkp).toHaveBeenCalledOnce();
  });

  it('has no focus button without a map to focus', () => {
    renderPage();
    expect(screen.queryByRole('button', { name: 'מקד במפה' })).toBeNull();
  });

  it('asks to add a sighting, which opens the form on the map', () => {
    const { onAdd } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'הוסף תצפית' }));
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('disables adding without a connection and says why', () => {
    renderPage({ canAdd: false, onDecide: undefined });
    expect(screen.getByRole('button', { name: 'הוסף תצפית' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('אין חיבור. פעולות חדשות חסומות.')).toBeTruthy();
  });

  it('is read-only once the mission ended', () => {
    renderPage({ ended: true, canAdd: false, onDecide: undefined });
    expect(screen.queryByRole('button', { name: 'הוסף תצפית' })).toBeNull();
    expect(screen.getByText('המסע הסתיים. נראה לאחרונה ותצפיות לקריאה בלבד.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'הפוך לנראה לאחרונה' })).toBeNull();
  });

  it('shows an empty state, a loading state and a failure with retry', () => {
    const { onRetry } = renderPage({ sightings: [] });
    expect(screen.getByText('אין תצפיות עדיין.')).toBeTruthy();
    expect(screen.getByText(/נקודה אחת פעילה, 0 תצפיות/)).toBeTruthy();
    document.body.innerHTML = '';
    renderPage({ sightings: undefined, loading: true });
    expect(screen.getByText('טוען תצפיות…')).toBeTruthy();
    document.body.innerHTML = '';
    const failed = renderPage({ sightings: undefined, loadFailed: true });
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(failed.onRetry).toHaveBeenCalledOnce();
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('shows the error of the last change', () => {
    renderPage({ error: 'לא ניתן לשמור' });
    expect(screen.getByRole('alert').textContent).toBe('לא ניתן לשמור');
  });

  it('on the phone shows its own bar and a way back to the Reports screen', () => {
    const onBack = vi.fn();
    renderPage({ phone: { connection: { state: 'up', label: 'זמין', detail: 'מחובר לשרת.' }, onBack } });
    expect(screen.getByRole('heading', { name: 'תצפיות' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה לדיווחים' }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
