import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Index from '../app/index';
import { TestProviders } from '../test/providers';

const gate = vi.hoisted(() => ({ focused: true, href: '/join' as string | null, dismissTo: vi.fn() }));
vi.mock('../auth', () => ({ useStartRoute: () => gate.href }));
vi.mock('expo-router', async () => {
  const { useEffect } = await import('react');
  return {
    useRouter: () => router,
    useFocusEffect: (effect: () => void) => useEffect(() => (gate.focused ? effect() : undefined), [effect]),
  };
});
const router = { dismissTo: gate.dismissTo };

const open = () => render(<Index />, { wrapper: TestProviders });

describe('the start gate, /', () => {
  beforeEach(() => {
    gate.dismissTo.mockClear();
    gate.focused = true;
    gate.href = '/join';
  });

  it('returns to the screen when it is already open under it, instead of stacking a second one', () => {
    open();
    expect(gate.dismissTo).toHaveBeenCalledWith('/join');
  });

  it('moves nothing while another screen covers it', () => {
    gate.focused = false;
    open();
    expect(gate.dismissTo).not.toHaveBeenCalled();
  });

  it('waits while it is not known where to go', () => {
    gate.href = null;
    open();
    expect(gate.dismissTo).not.toHaveBeenCalled();
  });
});
