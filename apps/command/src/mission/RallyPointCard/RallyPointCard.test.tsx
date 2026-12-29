import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Place } from '../../map/geocoding';
import { COORDS_ERROR } from '../../map/PlacePicker';
import { RallyPointCard } from '.';

const FOUND: Place = { id: 'p1', name: 'נחל עמוד', description: 'נחל עמוד, ישראל', center: [35.5, 32.9] };

// The search calls a geocoding service; a stand-in picks a fixed place.
vi.mock('../../map/PlaceSearch', () => ({
  PlaceSearch: ({ onSelect }: { onSelect: (place: Place) => void }) => (
    <button type="button" onClick={() => onSelect(FOUND)}>
      בחירת מקום
    </button>
  ),
}));

const point: LngLat = [35.1335, 31.7835];

function setup(props: Partial<Parameters<typeof RallyPointCard>[0]> = {}) {
  const handlers = {
    onChange: vi.fn(),
    onModeChange: vi.fn(),
    onEdit: vi.fn(),
    onDoneEditing: vi.fn(),
  };
  render(
    <RallyPointCard
      provider={{} as MapProvider}
      themeId="night"
      point={point}
      editing
      mode="search"
      busy={false}
      error={null}
      saved={false}
      blocked={null}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

describe('RallyPointCard', () => {
  it('shows the current point and that it is active', () => {
    setup();
    expect(screen.getByRole('region', { name: 'נקודת כינוס' })).toBeInTheDocument();
    // No map is beside the card: the point is searched or typed, never clicked.
    expect(screen.queryByRole('tab', { name: 'מפה' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'סגור' })).toBeNull();
    expect(screen.getByText('פעילה')).toBeInTheDocument();
    expect(screen.getByText('31.7835, 35.1335')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText('שינוי כינוס')).toBeInTheDocument();
  });

  it('says the change reaches Field at once, and offline searchers on their next connection (decision 92)', () => {
    setup();
    expect(screen.getByText('מתעדכן מיד ב-Field. מחפש לא מקוון יקבל בחיבור הבא.')).toBeInTheDocument();
  });

  it('changes the point to valid typed coordinates', () => {
    const { onChange } = setup({ mode: 'coords' });
    fireEvent.change(screen.getByRole('textbox', { name: 'קו רוחב' }), { target: { value: '31.7431' } });
    const lng = screen.getByRole('textbox', { name: 'קו אורך' });
    fireEvent.change(lng, { target: { value: '35.0127' } });
    fireEvent.blur(lng);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith([35.0127, 31.7431]);
  });

  it('refuses invalid coordinates and puts the fields back', () => {
    const { onChange } = setup({ mode: 'coords' });
    const lat = screen.getByRole('textbox', { name: 'קו רוחב' });
    fireEvent.change(lat, { target: { value: '91' } });
    fireEvent.blur(lat);
    expect(screen.getByText(COORDS_ERROR)).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    expect(lat).toHaveValue('31.7835');
  });

  it('changes the point to a found place', () => {
    const { onChange } = setup({ mode: 'search' });
    fireEvent.click(screen.getByRole('button', { name: 'בחירת מקום' }));
    expect(onChange).toHaveBeenCalledWith(FOUND.center);
  });

  it.each([
    ['ended', 'אי אפשר לשנות נקודת כינוס במסע שהסתיים.'],
    ['offline', 'אין חיבור לשרת. אפשר לשנות כשהחיבור יחזור.'],
  ] as const)('explains why it cannot change when %s, and offers no way to', (blocked, notice) => {
    setup({ blocked });
    expect(screen.getByText(notice)).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByText('31.7835, 35.1335')).toBeInTheDocument();
  });

  it('ignores a change while one is being saved', () => {
    const { onChange } = setup({ busy: true, mode: 'search' });
    expect(screen.getByText('מעדכן…')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'בחירת מקום' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows a failure as an alert and a success as a status', () => {
    setup({ error: 'אין חיבור לשרת. נקודת הכינוס לא נשמרה.' });
    expect(screen.getByRole('alert')).toHaveTextContent('אין חיבור לשרת. נקודת הכינוס לא נשמרה.');
  });

  it('confirms a saved change', () => {
    setup({ saved: true });
    expect(screen.getByRole('status')).toHaveTextContent('נקודת הכינוס עודכנה.');
  });

  describe('read-only view', () => {
    it('shows the point and an edit button, without any editing tools', () => {
      const { onEdit } = setup({ editing: false });
      expect(screen.getByText('31.7835, 35.1335')).toBeInTheDocument();
      expect(screen.queryByRole('tablist')).toBeNull();
      expect(screen.queryByText('שינוי כינוס')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'עריכה' }));
      expect(onEdit).toHaveBeenCalledOnce();
    });

    it('offers no edit button when changes are blocked', () => {
      setup({ editing: false, blocked: 'ended' });
      expect(screen.queryByRole('button', { name: 'עריכה' })).toBeNull();
    });

    it('goes back to reading from the editing tools', () => {
      const { onDoneEditing } = setup();
      expect(screen.queryByRole('button', { name: 'עריכה' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'סיום עריכה' }));
      expect(onDoneEditing).toHaveBeenCalledOnce();
    });

    it('names the place picker with the definite article', () => {
      setup();
      expect(screen.getByRole('tablist', { name: 'אופן הגדרת נקודת הכינוס' })).toBeInTheDocument();
    });

    it('still shows a change that is being saved, or that failed, after editing was left', () => {
      setup({ editing: false, busy: true, error: 'אין חיבור לשרת. נקודת הכינוס לא נשמרה.' });
      expect(screen.getByText('מעדכן…')).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent('נקודת הכינוס לא נשמרה');
      expect(screen.getByRole('heading', { name: 'נקודת כינוס' })).toBeInTheDocument();
    });

    it('still shows that the last change was saved', () => {
      setup({ editing: false, saved: true });
      expect(screen.getByRole('status')).toHaveTextContent('נקודת הכינוס עודכנה.');
    });
  });

  describe('confirming a new point', () => {
    const chosen: LngLat = [35.2, 31.8];

    it('asks before replacing the point, naming who gets it, with the chosen coordinates', () => {
      setup({ pending: chosen, onConfirm: vi.fn(), onCancelChange: vi.fn() });
      const confirm = screen.getByRole('alertdialog', { name: 'אישור החלפת נקודת כינוס' });
      expect(confirm).toHaveTextContent('הנקודה החדשה תישלח לכל המחפשים');
      expect(screen.getByText('31.8, 35.2')).toHaveAttribute('dir', 'ltr');
    });

    it('confirms or drops the chosen point', () => {
      const onConfirm = vi.fn();
      const onCancelChange = vi.fn();
      setup({ pending: chosen, onConfirm, onCancelChange });
      fireEvent.click(screen.getByRole('button', { name: 'החלף נקודת כינוס' }));
      expect(onConfirm).toHaveBeenCalledOnce();
      fireEvent.click(screen.getByRole('button', { name: 'בטל' }));
      expect(onCancelChange).toHaveBeenCalledOnce();
    });

    it('does not ask when nothing is chosen, or when changes are blocked', () => {
      setup();
      expect(screen.queryByRole('alertdialog')).toBeNull();
      cleanup();
      setup({ blocked: 'offline', pending: chosen });
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('cannot be confirmed twice while it is being saved', () => {
      setup({ pending: chosen, busy: true });
      expect(screen.getByRole('button', { name: 'החלף נקודת כינוס' })).toBeDisabled();
    });
  });
});
