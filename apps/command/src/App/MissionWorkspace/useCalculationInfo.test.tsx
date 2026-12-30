import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { probabilityInfoOf } from '../../map/probability';
import { mission } from '../../mission/fixtures';
import { useCalculationInfo } from './useCalculationInfo';

const request = vi.hoisted(() => vi.fn());
vi.mock('../../api', () => ({ apiRequest: request }));

const info = { ...probabilityInfoOf(undefined, undefined, true), hasMap: true };

function setup(current = mission) {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useCalculationInfo(info, current, true, false), { wrapper });
}

describe('useCalculationInfo', () => {
  it('shows the calculation while it runs, asks once, and says when nothing changed', async () => {
    let answer: (value: unknown) => void = () => undefined;
    request.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { result } = setup();
    act(() => result.current.onRecalculate?.());
    await waitFor(() => expect(result.current.updating).toBe(true));
    act(() => result.current.onRecalculate?.());
    expect(request).toHaveBeenCalledOnce();
    act(() => answer({ outcome: 'unchanged' }));
    await waitFor(() => expect(result.current.notices).toEqual([{ kind: 'info', text: 'חושב מחדש, ללא שינוי.' }]));
    expect(result.current.updating).toBe(false);
  });

  it('says a calculation that did not get through failed', async () => {
    request.mockRejectedValue(new Error('offline'));
    const { result } = setup();
    act(() => result.current.onRecalculate?.());
    await waitFor(() => expect(result.current.notices[0]?.text).toContain('נכשל'));
  });

  it('offers no calculation for an ended mission', () => {
    expect(setup({ ...mission, status: 'ended_located' }).result.current.onRecalculate).toBeUndefined();
  });
});
