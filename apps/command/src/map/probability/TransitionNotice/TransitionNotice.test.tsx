import { fireEvent, render, screen } from '@testing-library/react';
import type { ProbabilityBasis } from '@trace/schemas';
import { beforeEach, describe, expect, it } from 'vitest';
import { TransitionNotice } from './index';

const base = { category: 'hiker', terrainType: 'temperate-mountain', lkp: { position: [34.79, 31.25] } };
const transition: NonNullable<ProbabilityBasis['transition']> = {
  alternate: {
    climate: 'dry',
    terrain: 'mountain',
    subgroup: null,
    cases: 90,
    percentilesKm: [0.8, 1.9, 4.1, 9.7],
    source: { printedPage: 118, pdfPage: 138 },
  },
  scale: 0.8,
  zone: { origin: 'estimate', reason: 'x' },
};
const basis = { ...base, transition } as unknown as ProbabilityBasis;

describe('TransitionNotice', () => {
  beforeEach(() => localStorage.clear());

  it('tells the commander once that the map joins two tables, and stays closed after "הבנתי"', () => {
    const { rerender } = render(<TransitionNotice basis={basis} />);
    expect(screen.getByRole('alertdialog', { name: 'אזור מעבר בין אקלים ממוזג ליבש' })).toBeInTheDocument();
    expect(screen.getByText(/הסיכוי הגבוה מבין השתיים/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'הבנתי' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    // A recalculation with the same point and ground does not ask again, not even after a reload.
    rerender(<TransitionNotice basis={{ ...basis }} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    rerender(<TransitionNotice basis={undefined} />);
    rerender(<TransitionNotice basis={basis} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('asks again when the last known point moves', () => {
    const { rerender } = render(<TransitionNotice basis={basis} />);
    fireEvent.click(screen.getByRole('button', { name: 'הבנתי' }));
    rerender(<TransitionNotice basis={{ ...basis, lkp: { ...basis.lkp, position: [35.1, 31.4] } }} />);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('says nothing outside the zone', () => {
    render(<TransitionNotice basis={{ ...basis, transition: null }} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
