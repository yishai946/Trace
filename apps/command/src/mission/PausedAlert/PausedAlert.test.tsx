import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PausedAlert } from '.';

describe('PausedAlert', () => {
  it('says the search is paused and opens the mission control to resume', () => {
    const onResume = vi.fn();
    render(<PausedAlert status="paused" onResume={onResume} />);
    expect(screen.getByRole('status', { name: 'החיפוש מושהה' })).toHaveTextContent('מיקום המחפשים לא מתעדכן');
    fireEvent.click(screen.getByRole('button', { name: 'חדש חיפוש' }));
    expect(onResume).toHaveBeenCalled();
  });

  it('shows nothing while the mission is active or ended', () => {
    for (const status of ['active', 'ended_located', 'ended_stopped'] as const) {
      const { container } = render(<PausedAlert status={status} onResume={() => {}} />);
      expect(container).toBeEmptyDOMElement();
    }
  });
});
