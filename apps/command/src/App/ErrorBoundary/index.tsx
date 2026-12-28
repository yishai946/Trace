import { ErrorBoundary as SentryBoundary } from '@sentry/react';
import type { ReactNode } from 'react';
import { ErrorNotice } from './ErrorNotice';

/** Catches an error thrown while the console renders (and reports it), so it does not take the whole screen down. */
export function ErrorBoundary({ children }: { children: ReactNode }) {
  return <SentryBoundary fallback={<ErrorNotice />}>{children}</SentryBoundary>;
}
