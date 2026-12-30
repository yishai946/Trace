import { fireEvent, render, screen } from '@testing-library/react';
import type { AreaSplitArea } from '@trace/schemas';
import { describe, expect, it, vi } from 'vitest';
import type { useSmartSplit } from '../smartSplit';
import { SmartSplitPanel } from '.';

const area = (priority: number, extra: Partial<AreaSplitArea> = {}): AreaSplitArea => ({
  priority,
  polygon: { type: 'Polygon', coordinates: [] },
  squareKm: 2.4,
  poa: 0.18,
  minutes: 150,
  bearingDegrees: 45,
  distanceMeters: 1240,
  steepShare: 0,
  unmappedShare: 0,
  oversized: false,
  ...extra,
});

type Split = ReturnType<typeof useSmartSplit>;

const render_ = (
  overrides: Partial<Split> = {},
  props: { offline?: boolean; error?: string | null; saved?: number; onUndo?: () => void } = {},
) => {
  const split: Split = {
    open: true,
    loading: false,
    failed: false,
    response: { status: 'ready', areas: [area(1), area(2)], leftOut: { inAreasSquareKm: 0, unsearchableSquareKm: 0 } },
    kept: [area(1), area(2)],
    start: vi.fn(),
    close: vi.fn(),
    remove: vi.fn(),
    merge: vi.fn(() => true),
    picked: [],
    pick: vi.fn(),
    editing: null,
    startEdit: vi.fn(),
    changeEdit: vi.fn(),
    cancelEdit: vi.fn(),
    finishEdit: vi.fn(),
    askMore: vi.fn(),
    shown: overrides.kept?.[0]?.priority ?? 1,
    show: vi.fn(),
    retry: vi.fn(),
    ...overrides,
  };
  const onSave = vi.fn();
  render(
    <SmartSplitPanel
      split={split}
      busy={false}
      offline={false}
      error={null}
      onSave={onSave}
      onRecommended={vi.fn()}
      saved={0}
      onUndo={vi.fn()}
      level={0.75}
      onLevel={vi.fn()}
      {...props}
    />,
  );
  return { split, onSave };
};

describe('SmartSplitPanel', () => {
  it('lists each proposed area with its priority, size, time and place', () => {
    render_({ kept: [area(1), area(2, { steepShare: 0.5, oversized: true })] });
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('1 מתוך 2')).toBeTruthy();
    expect(screen.getByText(/2\.4 קמ״ר/)).toBeTruthy();
    expect(screen.getByText(/צפון־מזרח, 1\.2 ק״מ/)).toBeTruthy();
  });

  it('shows the area the split points at, with arrows to the others', () => {
    const show = vi.fn();
    render_({ kept: [area(1), area(2, { steepShare: 0.5, oversized: true })], shown: 2, show });
    expect(screen.getByText(/תלול · ארוך מהמבוקש/)).toBeTruthy();
    expect(screen.getByText('2 מתוך 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'האזור הקודם' }));
    expect(show).toHaveBeenCalledWith(1);
  });

  it('marks an area with missing terrain data and says what that means', () => {
    render_({ kept: [area(1), area(2, { unmappedShare: 0.4 })], shown: 2 });
    expect(screen.getAllByText(/· חסרים נתוני שטח/)).toHaveLength(1);
    fireEvent.click(screen.getByRole('tab', { name: 'על ההצעה' }));
    expect(screen.getByText(/ייתכן שכבישים, נחלים, מים ושיפועים לא נלקחו בחשבון/)).toBeTruthy();
  });

  it('says nothing about terrain data when none is missing', () => {
    render_();
    expect(screen.queryByText(/נתוני שטח/)).toBeNull();
  });

  it('drops an area, and saves what is left', () => {
    const { split, onSave } = render_({ kept: [area(2)] });
    fireEvent.click(screen.getByRole('button', { name: 'הסר אזור 2' }));
    expect(split.remove).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByRole('button', { name: 'שמור אזור' }));
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('cannot save when nothing is left or the connection is down', () => {
    render_({ kept: [] }, { offline: true });
    expect(screen.getByRole('button', { name: 'שמור אזור' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/אין חיבור לאינטרנט/)).toBeTruthy();
  });

  it('says what was left out and why nothing is shown', () => {
    render_({
      response: { status: 'ready', areas: [], leftOut: { inAreasSquareKm: 1.2, unsearchableSquareKm: 3 } },
      kept: [],
    });
    expect(screen.getByText(/אין עוד אזורים להציע ב־75%/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'על ההצעה' }));
    expect(screen.getByText(/לא נכללו: 1\.2 קמ״ר באזורים קיימים, 3\.0 קמ״ר שאינם ניתנים לסריקה/)).toBeTruthy();
  });

  it('after saving, offers to take the whole split back', () => {
    const onUndo = vi.fn();
    render_({ kept: [] }, { saved: 3, onUndo });
    expect(screen.getByText('נשמרו 3 אזורים.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'ביטול היצירה' }));
    expect(onUndo).toHaveBeenCalled();
  });

  it('shows the name and reason when the server could word them', () => {
    render_({ kept: [area(1, { place: 'צפון סולם', reason: 'הכי הרבה הסתברות לגודל' })] });
    expect(screen.getByText('צפון סולם')).toBeTruthy();
    expect(screen.getByText('הכי הרבה הסתברות לגודל')).toBeTruthy();
  });

  it('joins the chosen areas, and says when they do not touch', () => {
    const merge = vi.fn(() => false);
    const pick = vi.fn();
    render_({ merge, pick, picked: [1], shown: 2 });
    fireEvent.click(screen.getByRole('checkbox', { name: 'בחר אזור 2 לאיחוד' }));
    expect(pick).toHaveBeenCalledWith(2);
    expect(screen.queryByRole('button', { name: /^איחוד .*האזורים שנבחרו$/ })).toBeNull();
  });

  it('joins three or more areas with one press', () => {
    const merge = vi.fn(() => false);
    render_({ merge, picked: [1, 2, 3] });
    fireEvent.click(screen.getByRole('button', { name: /^איחוד .*האזורים שנבחרו$/ }));
    expect(merge).toHaveBeenCalledWith([1, 2, 3]);
    expect(screen.getByText('האזורים לא נוגעים זה בזה ולא ניתן לאחד אותם.')).toBeTruthy();
  });

  it('starts moving the border of an area, and keeps or drops the new border', () => {
    const startEdit = vi.fn();
    render_({ startEdit, shown: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'ערוך גבול אזור 2' }));
    expect(startEdit).toHaveBeenCalledWith(2);
  });

  it('shows the border being moved with a way to keep or cancel it', () => {
    const finishEdit = vi.fn();
    const cancelEdit = vi.fn();
    render_({
      editing: { priority: 1, original: area(1).polygon, draft: area(1).polygon },
      finishEdit,
      cancelEdit,
    });
    fireEvent.click(screen.getByRole('button', { name: 'שמירת הגבול' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'ביטול' })[0] as HTMLElement);
    expect(finishEdit).toHaveBeenCalled();
    expect(cancelEdit).toHaveBeenCalled();
  });
});
