import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Participant } from '@trace/schemas';
import { SearcherPanel } from '.';
import { participants } from '../fixtures';
import { dateTimeLabel } from '../timeLabel';

const searcher: Participant = {
  ...participants[0]!,
  position: [35.0166, 31.7471],
  lastUpdateAt: '2026-10-03T13:58:41.000Z',
  battery: { level: 77, measuredAt: '2026-10-03T13:58:00.000Z' },
};

const props = {
  polygonName: 'ואדי צפוני',
  coveredSquareMeters: 3800,
  coverageFailed: false,
  onRetryCoverage: vi.fn(),
  onClose: vi.fn(),
};

const field = (name: string) => within(screen.getByText(name, { selector: 'dt' }).parentElement as HTMLElement);

describe('SearcherPanel', () => {
  it('shows the seven fields of UC-C10, the status in the head', () => {
    render(<SearcherPanel searcher={searcher} {...props} />);
    expect(screen.getByRole('region', { name: 'פרטי מחפש' })).toBeTruthy();
    expect(screen.getByText('דנה כהן')).toBeTruthy();
    expect(field('מיקום נוכחי').getByText('31.7471, 35.0166')).toBeTruthy();
    expect(field('פוליגון').getByText('ואדי צפוני')).toBeTruthy();
    expect(screen.getByText('בחיפוש')).toBeTruthy();
    expect(field('שטח שכוסה').getByText('3.8 דונם')).toBeTruthy();
    expect(field('עדכון אחרון').getByText('16:58')).toBeTruthy();
    expect(field('קישוריות').getByText('מקוון')).toBeTruthy();
    expect(field('סוללה').getByText('77%')).toBeTruthy();
  });

  it('shows the searcher on the map, only with a position', () => {
    const onShowOnMap = vi.fn();
    const { rerender } = render(<SearcherPanel searcher={searcher} {...props} onShowOnMap={onShowOnMap} />);
    fireEvent.click(screen.getByRole('button', { name: 'הצג במפה' }));
    expect(onShowOnMap).toHaveBeenCalledOnce();

    rerender(<SearcherPanel searcher={{ ...searcher, position: null }} {...props} onShowOnMap={onShowOnMap} />);
    expect(screen.queryByRole('button', { name: 'הצג במפה' })).toBeNull();
  });

  it('shows a searcher with no report yet without inventing values', () => {
    const fresh = { ...searcher, position: null, positionAt: null, lastUpdateAt: null, battery: null, offline: true };
    render(<SearcherPanel searcher={fresh} {...props} polygonName={null} coveredSquareMeters={0} />);
    expect(field('מיקום נוכחי').getByText('אין עדיין')).toBeTruthy();
    expect(field('פוליגון').getByText('—')).toBeTruthy();
    expect(field('עדכון אחרון').getByText('אין עדיין')).toBeTruthy();
    expect(field('קישוריות').getByText('לא מקוון')).toBeTruthy();
    expect(field('סוללה').getByText('לא דווחה')).toBeTruthy();
    expect(field('שטח שכוסה').getByText('אין עדיין')).toBeTruthy();
  });

  it('does not call a searcher who is not searching offline, and says so', () => {
    const idle = { ...searcher, taskStatus: 'ready' as const, offline: true };
    render(<SearcherPanel searcher={idle} {...props} />);
    expect(field('קישוריות').getByText('לא בחיפוש')).toBeTruthy();
    expect(screen.queryByText('לא מקוון')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows the data of a searcher who stopped searching as the last known, with its date', () => {
    const lost = '2026-10-03T13:50:00.000Z';
    const stopped = { ...searcher, taskStatus: 'finished' as const, gpsUnavailableSince: lost };
    render(<SearcherPanel searcher={stopped} {...props} />);
    expect(field('מיקום אחרון ידוע').getByText('31.7471, 35.0166')).toBeTruthy();
    expect(field('סוללה (אחרונה)').getByText('77%')).toBeTruthy();
    expect(field('GPS (אחרון)').getByText(/לא זמין מאז/).textContent).toBe(`לא זמין מאז ${dateTimeLabel(lost)}`);
    expect(
      field('עדכון אחרון').getByText(dateTimeLabel(searcher.lastUpdateAt!), { normalizer: (t) => t }),
    ).toBeTruthy();
    expect(screen.queryByText('מיקום נוכחי')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('dates the last position by itself, not by a later battery report', () => {
    const positionAt = '2026-10-01T09:00:00.000Z';
    const stopped = { ...searcher, taskStatus: 'finished' as const, positionAt };
    render(<SearcherPanel searcher={stopped} {...props} />);
    expect(field('מיקום אחרון ידוע').getByText(dateTimeLabel(positionAt), { normalizer: (t) => t })).toBeTruthy();
    expect(
      field('עדכון אחרון').getByText(dateTimeLabel(searcher.lastUpdateAt!), { normalizer: (t) => t }),
    ).toBeTruthy();
  });

  it('does not call anything last for a searcher who never reported', () => {
    const fresh = { ...searcher, taskStatus: 'ready' as const, position: null, positionAt: null };
    render(<SearcherPanel searcher={{ ...fresh, lastUpdateAt: null, battery: null }} {...props} />);
    expect(field('מיקום נוכחי').getByText('אין עדיין')).toBeTruthy();
    expect(field('סוללה').getByText('לא דווחה')).toBeTruthy();
  });

  it('says the last GPS state was working, and none when nothing was reported', () => {
    const stopped = { ...searcher, taskStatus: 'paused' as const };
    const { rerender } = render(<SearcherPanel searcher={stopped} {...props} />);
    expect(field('GPS (אחרון)').getByText('תקין')).toBeTruthy();
    const silent = { ...stopped, position: null, positionAt: null, lastUpdateAt: null, battery: null };
    rerender(<SearcherPanel searcher={silent} {...props} />);
    expect(screen.queryByText('GPS (אחרון)')).toBeNull();
  });

  it('keeps the live labels while the searcher is searching', () => {
    render(<SearcherPanel searcher={searcher} {...props} />);
    expect(field('מיקום נוכחי').getByText('31.7471, 35.0166')).toBeTruthy();
    expect(screen.queryByText('GPS (אחרון)')).toBeNull();
  });

  it('shows square meters for a small area', () => {
    render(<SearcherPanel searcher={searcher} {...props} coveredSquareMeters={420} />);
    expect(field('שטח שכוסה').getByText('420 מ״ר')).toBeTruthy();
  });

  it('says when GPS is unavailable', () => {
    const noGps = { ...searcher, gpsUnavailableSince: '2026-10-03T13:50:00.000Z' };
    render(<SearcherPanel searcher={noGps} {...props} />);
    expect(screen.getByRole('status').textContent).toContain('GPS לא זמין מאז 16:50');
  });

  it('shows the covered area loading and failing, and retries', () => {
    const { rerender } = render(<SearcherPanel searcher={searcher} {...props} coveredSquareMeters={null} />);
    expect(field('שטח שכוסה').getByText('טוען…')).toBeTruthy();
    rerender(<SearcherPanel searcher={searcher} {...props} coveredSquareMeters={null} coverageFailed />);
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(props.onRetryCoverage).toHaveBeenCalledOnce();
  });

  it('calls the searcher and closes', () => {
    render(<SearcherPanel searcher={searcher} {...props} />);
    expect(screen.getByRole('link', { name: /התקשר/ }).getAttribute('href')).toBe('tel:+972526114085');
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(props.onClose).toHaveBeenCalledOnce();
  });

  it('shows the profile the searcher filled in, and updates when it changes (UC-F18)', () => {
    const { rerender } = render(<SearcherPanel searcher={searcher} {...props} />);
    fireEvent.click(screen.getByRole('tab', { name: 'פרופיל' }));
    expect(screen.getByText('המחפש עוד לא מילא פרופיל')).toBeTruthy();
    const fieldProfile = {
      fitness: 'medium' as const,
      experience: null,
      skills: ['drone' as const],
      equipment: [],
      organization: null,
      links: [],
      note: null,
      updatedAt: '2026-10-03T13:00:00.000Z',
    };
    rerender(<SearcherPanel searcher={{ ...searcher, fieldProfile }} {...props} />);
    expect(field('כושר גופני').getByText('בינוני')).toBeTruthy();
    expect(field('מיומנויות').getByText('רחפן')).toBeTruthy();
  });
});
