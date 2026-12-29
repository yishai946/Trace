import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MissionNav } from '.';

const shortWindow = () =>
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));

const nav = (props: Partial<Parameters<typeof MissionNav>[0]> = {}) =>
  render(<MissionNav missionName="מסע 0412" view="map" onNavigate={vi.fn()} {...props} />);

const row = (name: string) => screen.getByRole('button', { name });
const submenu = (name: string) => screen.queryByRole('group', { name });

describe('MissionNav in a short window', () => {
  beforeEach(shortWindow);
  afterEach(() => vi.unstubAllGlobals());

  it('shows five rows: the map, SOS and the Timeline on their own, and two groups', () => {
    nav();
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['מפה', 'SOS', 'ציר זמן']);
    for (const name of ['חיפוש', 'עדכונים']) expect(row(name)).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens a group on press and goes to the chosen screen', () => {
    const onNavigate = vi.fn();
    nav({ onNavigate });
    fireEvent.click(row('עדכונים'));
    const panel = submenu('עדכונים');
    expect(panel).not.toBeNull();
    fireEvent.click(within(panel as HTMLElement).getByRole('link', { name: 'תצפיות' }));
    expect(onNavigate).toHaveBeenCalledWith('sightings');
    expect(submenu('עדכונים')).toBeNull();
  });

  it('marks the group that holds the open screen', () => {
    nav({ view: 'searchers' });
    expect(row('חיפוש')).toHaveAttribute('aria-current', 'true');
    expect(row('עדכונים')).not.toHaveAttribute('aria-current');
  });

  it('carries the counts of its screens on the group row, and says when they are not known', () => {
    const { unmount } = nav({ counts: { reports: 2, sightings: 1 } });
    expect(row('עדכונים, 3 חדשים').textContent).toContain('3');
    unmount();
    nav({ counts: { reports: null, messages: 3 } });
    expect(row('עדכונים, המצב לא ידוע').textContent).toContain('?');
  });

  it('switches to another group on press, and closes on a second press', () => {
    nav();
    fireEvent.click(row('חיפוש'));
    fireEvent.click(row('עדכונים'));
    expect(submenu('חיפוש')).toBeNull();
    expect(submenu('עדכונים')).not.toBeNull();
    fireEvent.click(row('עדכונים'));
    expect(submenu('עדכונים')).toBeNull();
  });

  it('leaves the focus where it is when the pointer opens a group', () => {
    nav();
    fireEvent.pointerEnter(row('חיפוש'), { pointerType: 'mouse' });
    fireEvent.pointerOver(row('חיפוש'), { pointerType: 'mouse' });
    expect(document.body).toHaveFocus();
  });

  it('enters a pressed group with the arrow instead of closing it', () => {
    nav();
    fireEvent.click(row('חיפוש'));
    fireEvent.keyDown(row('חיפוש'), { key: 'ArrowLeft' });
    expect(screen.getByRole('link', { name: 'אזורי חיפוש' })).toHaveFocus();
  });

  it('stops on the row when Shift+Tab leaves the group, and dismisses on Escape from anywhere', () => {
    nav();
    fireEvent.keyDown(row('חיפוש'), { key: 'ArrowLeft' });
    const first = screen.getByRole('link', { name: 'אזורי חיפוש' });
    expect(fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(row('חיפוש')).toHaveFocus();
    fireEvent.click(row('עדכונים'));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(submenu('עדכונים')).toBeNull();
  });

  it('closes a pressed group on a press outside it, but not on one inside it', () => {
    nav();
    fireEvent.click(row('חיפוש'));
    fireEvent.pointerDown(screen.getByRole('link', { name: 'מחפשים' }));
    expect(submenu('חיפוש')).not.toBeNull();
    fireEvent.pointerDown(document.body);
    expect(submenu('חיפוש')).toBeNull();
  });

  it('moves focus into a group opened from the keyboard, and back to its row on Escape', () => {
    nav();
    act(() => row('חיפוש').focus());
    fireEvent.keyDown(row('חיפוש'), { key: 'ArrowLeft' });
    const first = screen.getByRole('link', { name: 'אזורי חיפוש' });
    expect(first).toHaveFocus();
    fireEvent.keyDown(first, { key: 'Escape' });
    expect(submenu('חיפוש')).toBeNull();
    expect(row('חיפוש')).toHaveFocus();
  });
});
