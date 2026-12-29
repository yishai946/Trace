import type { ReactNode } from 'react';
import { UndeliveredSosBar } from '../UndeliveredSosBar';

/**
 * Puts the undelivered SOS bar inside every screen of the root stack (#1209). Inside, not beside the stack: iOS draws a
 * modal screen (the report and sighting forms) over everything beside it.
 */
export function sosBarLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <UndeliveredSosBar root />
    </>
  );
}
