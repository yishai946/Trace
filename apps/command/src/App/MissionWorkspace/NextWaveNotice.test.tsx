import { fireEvent, render, screen } from '@testing-library/react';
import type { MissionPolygon } from '@trace/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recordWave } from '../../mission/waveRecord';
import { NextWaveNotice } from './NextWaveNotice';

const polygon = (id: string, status: MissionPolygon['status']) => ({ id, status }) as MissionPolygon;
const notice = (polygons: MissionPolygon[], canPropose = true) => (
  <NextWaveNotice missionId="m1" polygons={polygons} canPropose={canPropose} onPropose={vi.fn()} />
);

describe('NextWaveNotice', () => {
  beforeEach(() => localStorage.clear());

  it('offers the next wave once the areas of a wave are taken and few are free', () => {
    recordWave('m1', ['a', 'b']);
    const onPropose = vi.fn();
    const taken = [polygon('a', 'active'), polygon('b', 'completed')];
    const { rerender } = render(<NextWaveNotice missionId="m1" polygons={taken} canPropose onPropose={onPropose} />);
    fireEvent.click(screen.getByRole('button', { name: 'הצע עוד אזורים' }));
    expect(onPropose).toHaveBeenCalled();
    rerender(notice(taken, false));
    expect(screen.queryByRole('status')).toBeNull();
    rerender(notice([polygon('a', 'active'), polygon('b', 'unassigned'), polygon('c', 'unassigned')]));
    expect(screen.queryByRole('status')).toBeNull();
    // Nobody has taken an area of the wave yet.
    rerender(notice([polygon('a', 'unassigned')]));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says nothing about an area drawn by hand', () => {
    render(notice([polygon('drawn', 'unassigned')]));
    expect(screen.queryByRole('status')).toBeNull();
    recordWave('m1', ['deleted']);
    render(notice([polygon('drawn', 'unassigned')]));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('stays away after "not now", also when shown again, until the next wave', () => {
    recordWave('m1', ['a']);
    const first = render(notice([polygon('a', 'active')]));
    fireEvent.click(screen.getByRole('button', { name: 'לא עכשיו' }));
    expect(screen.queryByRole('status')).toBeNull();
    first.unmount();
    const second = render(notice([polygon('a', 'active')]));
    expect(screen.queryByRole('status')).toBeNull();
    second.unmount();
    recordWave('m1', ['b']);
    render(notice([polygon('b', 'active')]));
    expect(screen.getByRole('status')).toBeTruthy();
  });
});
