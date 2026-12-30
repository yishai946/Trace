import { fireEvent, render, screen } from '@testing-library/react';
import type { MissionPolygon } from '@trace/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StaleArea } from '../../../mission/staleAreas';
import { AreaNotices } from './index';

const stale = vi.hoisted(() => ({ current: new Map<string, StaleArea>() }));
const remove = vi.hoisted(() => vi.fn());
const failed = vi.hoisted(() => ({ current: false }));
vi.mock('../../../mission/staleAreas', () => ({ useStaleAreas: () => stale.current }));
vi.mock('../../../mission/missionQueries', () => ({
  usePolygonMutations: () => ({ removeMany: { mutate: remove, isPending: false, isError: failed.current } }),
}));

const polygons = [
  { id: 'a', name: 'אזור 1', status: 'unassigned' },
  { id: 'b', name: 'אזור 2', status: 'active' },
] as MissionPolygon[];
const left = (replaceable: boolean) => ({ atCreation: 0.3, now: 0.05, replaceable });
const onReplace = vi.fn();
const notice = (canPropose = true) => (
  <AreaNotices missionId="m1" polygons={polygons} canPropose={canPropose} onPropose={vi.fn()} onReplace={onReplace} />
);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('AreaNotices with less relevant areas', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    failed.current = false;
    stale.current = new Map([
      ['a', left(true)],
      ['b', left(false)],
    ]);
  });

  it('offers replacements for the free ones only, and removes them only once confirmed', () => {
    render(notice());
    expect(screen.getByRole('status').textContent).toContain('2 אזורים פחות רלוונטיים');
    press('הצע תחליפים');
    expect(onReplace).toHaveBeenCalledWith(['a']);
    press(/הסר שלא נסרקו/);
    expect(remove).not.toHaveBeenCalled();
    press('הסר');
    expect(remove).toHaveBeenCalledWith(['a']);
  });

  it('offers no replacement when every one of them is kept', () => {
    stale.current = new Map([['b', left(false)]]);
    render(notice());
    expect(screen.queryByRole('button', { name: 'הצע תחליפים' })).toBeNull();
  });

  it('stays away after "not now" until another area is left behind', () => {
    stale.current = new Map([['a', left(true)]]);
    const { rerender } = render(notice());
    press('לא עכשיו');
    expect(screen.queryByRole('status')).toBeNull();
    stale.current = new Map([
      ['a', left(true)],
      ['b', left(false)],
    ]);
    rerender(notice());
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('says that the areas were not removed', () => {
    failed.current = true;
    render(notice());
    expect(screen.getByRole('alert').textContent).toContain('לא הוסרו');
  });

  it('says nothing while areas cannot be changed', () => {
    render(notice(false));
    expect(screen.queryByRole('status')).toBeNull();
  });
});
