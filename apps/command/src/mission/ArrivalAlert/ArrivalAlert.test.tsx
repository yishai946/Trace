import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { arrivalsOf } from '../arrivals';
import { reportFinding, sightingC } from '../fixtures';
import { ArrivalAlert } from '.';

const arrivals = arrivalsOf({ reports: [reportFinding], sightings: [sightingC], seen: new Set() });

describe('ArrivalAlert', () => {
  it('announces the newest arrival, counts the rest, and opens it', () => {
    const onOpen = vi.fn();
    render(<ArrivalAlert arrivals={arrivals} onOpen={onOpen} onDismiss={() => {}} />);
    const alert = screen.getByRole('alert', { name: 'חדש: תצפית על הנעדר' });
    expect(alert).toHaveTextContent('חדש · 2');
    expect(alert).toHaveTextContent('אלון שגיא');
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(onOpen).toHaveBeenCalledWith(arrivals[0]);
  });

  it('names a report by its category and can be closed', () => {
    const onDismiss = vi.fn();
    render(<ArrivalAlert arrivals={arrivals.slice(1)} onOpen={() => {}} onDismiss={onDismiss} />);
    expect(screen.getByRole('alert', { name: 'חדש: דיווח, ממצא / רמז' })).toHaveTextContent('כפפה אפורה ליד השביל');
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(onDismiss).toHaveBeenCalled();
  });

  it('shows nothing without arrivals', () => {
    const { container } = render(<ArrivalAlert arrivals={[]} onOpen={() => {}} onDismiss={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
