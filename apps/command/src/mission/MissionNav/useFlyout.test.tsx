import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MissionNav } from '.';

// The submenu sits left of the rows (RTL): x 0-200, its right edge facing them.
const BOX = { ...new DOMRect(), left: 0, right: 200, top: 100, bottom: 250 };

const row = (name: string) => screen.getByRole('button', { name });
const submenu = (name: string) => screen.queryByRole('group', { name });
const move = (target: Element, x: number, y: number) =>
  act(() => void fireEvent.pointerMove(target, { clientX: x, clientY: y, pointerType: 'mouse' }));
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** Opens "search" by hover and leaves its row at (300, 110). */
function hoverSearch() {
  render(<MissionNav missionName="מסע 0412" view="map" onNavigate={vi.fn()} />);
  fireEvent.pointerEnter(row('חיפוש'), { pointerType: 'mouse' });
  fireEvent.pointerOver(row('חיפוש'), { pointerType: 'mouse' });
  move(row('חיפוש'), 300, 110);
}

describe('the hover submenu of the grouped navigation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(BOX);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('keeps the group while the pointer crosses another row on its way to the submenu', () => {
    hoverSearch();
    expect(submenu('חיפוש')).not.toBeNull();
    move(row('עדכונים'), 260, 140);
    move(row('עדכונים'), 220, 170);
    expect(submenu('חיפוש')).not.toBeNull();
    expect(submenu('עדכונים')).toBeNull();
  });

  it('switches at once when the pointer goes straight to another group', () => {
    hoverSearch();
    move(row('עדכונים'), 300, 150);
    expect(submenu('עדכונים')).not.toBeNull();
    expect(submenu('חיפוש')).toBeNull();
  });

  it('switches to the row the pointer rests on, even inside the triangle', () => {
    hoverSearch();
    move(row('עדכונים'), 260, 140);
    wait(600);
    expect(submenu('עדכונים')).not.toBeNull();
  });

  it('closes shortly after the pointer leaves, unless the group was pressed', () => {
    hoverSearch();
    move(document.body, 400, 400);
    wait(300);
    expect(submenu('חיפוש')).toBeNull();
    fireEvent.click(row('עדכונים'));
    move(document.body, 400, 400);
    wait(1000);
    expect(submenu('עדכונים')).not.toBeNull();
  });
});
