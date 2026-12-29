import { vi } from 'vitest';

/** Stands in for the navigator's guard: tests render forms without a navigator, and press "back" through this. */
const guard = { prevent: false, onBlocked: (_leave: () => void) => {} };

export const release = vi.fn(() => {
  guard.prevent = false;
});

export function useLeaveGuard(prevent: boolean, onBlocked: (leave: () => void) => void): () => void {
  guard.prevent = prevent;
  guard.onBlocked = onBlocked;
  return release;
}

/** The device's back button: `leave` runs unless the screen holds it. */
export function pressBack(leave: () => void): void {
  if (guard.prevent) guard.onBlocked(leave);
  else leave();
}
