import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '.';

function Broken(): never {
  throw new Error('boom');
}

describe('ErrorBoundary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows what it wraps while nothing fails', () => {
    render(
      <ErrorBoundary>
        <p>המסך</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('המסך')).toBeInTheDocument();
  });

  it('shows a notice with a reload instead of a blank screen when the screen throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('משהו השתבש');
    fireEvent.click(screen.getByRole('button', { name: 'טען מחדש' }));
    expect(reload).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});
