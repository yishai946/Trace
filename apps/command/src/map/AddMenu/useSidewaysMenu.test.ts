import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSidewaysMenu } from './useSidewaysMenu';

const shortWindow = (matches: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }));

const place = (element: Element, box: Partial<DOMRect>) =>
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ ...new DOMRect(), ...box });

/** The hook with its button at the bottom corner, and a navigation column that ends at `navBottom`. */
function opened(navBottom: number) {
  const button = document.createElement('button');
  const nav = document.createElement('nav');
  nav.setAttribute('data-mission-nav', '');
  document.body.append(nav, button);
  place(button, { left: 1224, bottom: 434 });
  place(nav, { left: 1153, bottom: navBottom });
  const { result } = renderHook(() => useSidewaysMenu());
  result.current.triggerRef.current = button;
  act(() => result.current.onOpenChange(true));
  return result.current;
}

describe('useSidewaysMenu', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it('opens above the button in a window that has room', () => {
    shortWindow(false);
    expect(opened(307)).toMatchObject({ placement: 'top start', offset: 8 });
  });

  it('opens beside the button, past the navigation when the menu would reach it', () => {
    shortWindow(true);
    expect(opened(307)).toMatchObject({ placement: 'left bottom', offset: 79 });
  });

  it('stays next to the button when the menu ends under the navigation', () => {
    shortWindow(true);
    expect(opened(200)).toMatchObject({ placement: 'left bottom', offset: 8 });
  });
});
