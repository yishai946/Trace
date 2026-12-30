// @vitest-environment jsdom
import { emptyMissionMapData } from '@trace/map';
import { act, fireEvent, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useLkpLabel } from './useLkpLabel';
import { pickedLkp, useLkpPick } from './useLkpPick';

vi.mock('./useLkpLabel', () => ({ useLkpLabel: vi.fn() }));

const data = {
  ...emptyMissionMapData,
  lkp: { id: 'lkp', position: [35, 31] as [number, number], time: '13:05' },
  lkpHistory: [{ id: 'old', position: [35.1, 31.1] as [number, number], time: '12:10' }],
};

describe('pickedLkp', () => {
  it('is the current point or a past one, and says which', () => {
    expect(pickedLkp(data, 'lkp')).toMatchObject({ time: '13:05', past: false });
    expect(pickedLkp(data, 'old')).toMatchObject({ time: '12:10', past: true });
  });

  it('is nothing before a click, or for a point that is gone', () => {
    expect(pickedLkp(data, null)).toBeNull();
    expect(pickedLkp(data, 'gone')).toBeNull();
  });
});

describe('useLkpPick', () => {
  const written = vi.mocked(useLkpLabel);
  const shown = () => written.mock.lastCall?.[2] ?? null;
  const render = () =>
    renderHook((highlight: [number, number] | null) => useLkpPick({ current: null }, false, { ...data, highlight }), {
      initialProps: null as [number, number] | null,
    });

  it('writes the label of the clicked point, and Escape takes it away', () => {
    const { result } = render();
    act(() => result.current('old'));
    expect(shown()).toMatchObject({ time: '12:10', past: true });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(shown()).toBeNull();
  });

  it('keeps the label while the ring is on its point, and drops it when the ring moves or goes', () => {
    const { result, rerender } = render();
    act(() => result.current('old'));
    rerender([35.1, 31.1]);
    expect(shown()).not.toBeNull();
    rerender([35.2, 31.2]);
    expect(shown()).toBeNull();
    act(() => result.current('old'));
    rerender(null);
    expect(shown()).toBeNull();
  });
});
