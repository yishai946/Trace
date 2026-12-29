import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSendOnce } from '.';

const setup = () => renderHook(() => useSendOnce());

describe('useSendOnce', () => {
  it('drops a send while another has not settled', () => {
    const { result } = setup();
    const second = vi.fn();
    result.current.sendOnce(() => {});
    result.current.sendOnce(second);
    expect(second).not.toHaveBeenCalled();
    expect(result.current.isSending()).toBe(true);
  });

  it('lets the next send through once the first has settled', () => {
    const { result } = setup();
    const next = vi.fn();
    result.current.sendOnce((settled) => settled());
    result.current.sendOnce(next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('can be released by a caller that learns of the end some other way, across renders', () => {
    const { result, rerender } = setup();
    const { release } = result.current;
    result.current.sendOnce(() => {});
    rerender();
    expect(result.current.release).toBe(release);
    release();
    expect(result.current.isSending()).toBe(false);
  });
});
