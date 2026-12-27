import { fireEvent, render, screen } from '@testing-library/react';
import type { ProbabilityBasisResponse } from '@trace/schemas';
import { describe, expect, it, vi } from 'vitest';
import type { ProbabilityInfo } from '../info';
import { BasisPanel } from './index';

const basisResponse: ProbabilityBasisResponse = {
  version: 2,
  createdAt: '2026-12-25T10:00:00.000Z',
  basis: {
    category: 'hiker',
    terrainType: 'dry-mountain',
    lkp: { position: [34.78, 32.08], observedAt: '2026-12-25T08:00:00.000Z' },
    distance: {
      climate: 'dry',
      terrain: 'mountain',
      subgroup: null,
      cases: 120,
      percentilesKm: [0.8, 1.9, 4.1, 9.7],
      source: { printedPage: 118, pdfPage: 138 },
      selection: 'exact',
      requested: { climate: 'dry', terrain: 'mountain' },
      israelFit: 'strong',
    },
    terrain: {
      status: 'ready',
      classes: {
        woods: { multiplier: 1.6, bookShare: 0.3, localShare: 0.1 },
        road: { multiplier: 1, bookShare: 0.2, localShare: 0.2 },
      },
      cases: 85,
      origin: { kind: 'book', source: { printedPage: 120, pdfPage: 140 } },
      layers: { slope: true, landCover: true },
    },
    transition: null,
    clues: [],
    parametersVersion: 'v1',
  },
};

const info: ProbabilityInfo = {
  hasMap: true,
  notices: [],
  radius95Meters: 9700,
  rangeRadiusMeters: 11640,
  rowProbability: 0.05,
  tierMinimums: { veryHigh: null, high: null, medium: null },
  terrainCases: 85,
  basis: basisResponse,
  calculatedAt: '2026-12-25T10:00:00.000Z',
  updatedAt: '2026-12-25T11:00:00.000Z',
  searchedShare: 0.12,
};

describe('BasisPanel', () => {
  it('names the category, the book distances and the terrain multipliers with their source', () => {
    render(<BasisPanel info={info} onClose={() => undefined} />);
    expect(screen.getByText(/מטייל · אקלים יבש, הררי/)).toBeInTheDocument();
    expect(screen.getByText(/95% עד 9.7 ק״מ/)).toBeInTheDocument();
    expect(screen.getByText(/עמוד 118 · 120 מקרים/)).toBeInTheDocument();
    expect(screen.getByText(/יער: פי 1.60/)).toBeInTheDocument();
    expect(screen.queryByText(/דרכים/)).toBeNull();
    expect(screen.getByText(/מהספר, עמוד 120 · 85 מקרים בטבלה/)).toBeInTheDocument();
  });

  it('says how much was searched and states the limits', () => {
    render(<BasisPanel info={info} onClose={() => undefined} />);
    expect(screen.getByText(/הוריד כ־12% מההסתברות/)).toBeInTheDocument();
    expect(screen.getByText(/ברובם אמריקאים/)).toBeInTheDocument();
  });

  it('warns, with no multipliers, when the map was made without terrain data', () => {
    const terrain = { ...basisResponse.basis.terrain, status: 'missing' as const };
    const missing = { ...basisResponse, basis: { ...basisResponse.basis, terrain } };
    render(<BasisPanel info={{ ...info, basis: missing }} onClose={() => undefined} />);
    expect(screen.getByText(/המפה לפי המרחק בלבד/)).toBeInTheDocument();
    expect(screen.queryByText(/יער: פי/)).toBeNull();
  });

  it('marks our own estimates, and waits while the basis loads', () => {
    const origin = { kind: 'estimate' as const, reason: 'אין טבלה' };
    const terrain = { ...basisResponse.basis.terrain, origin };
    const estimate = { ...basisResponse, basis: { ...basisResponse.basis, terrain } };
    const { rerender } = render(<BasisPanel info={{ ...info, basis: estimate }} onClose={() => undefined} />);
    expect(screen.getByText(/הערכה שלנו: אין טבלה/)).toBeInTheDocument();
    rerender(<BasisPanel info={{ ...info, basis: null }} onClose={() => undefined} />);
    expect(screen.getByText('פירוט החישוב נטען…')).toBeInTheDocument();
  });

  it('shows the fit to Israel, and warns which table replaced a missing one', () => {
    const { distance } = basisResponse.basis;
    render(<BasisPanel info={info} onClose={() => undefined} />);
    expect(screen.getByText('התאמה לישראל: חזקה (הערכה שלנו)')).toBeInTheDocument();
    const replaced = {
      ...distance,
      climate: 'temperate',
      selection: 'replaced' as const,
      israelFit: 'weak' as const,
    };
    const response = { ...basisResponse, basis: { ...basisResponse.basis, distance: replaced } };
    render(<BasisPanel info={{ ...info, basis: response }} onClose={() => undefined} />);
    expect(screen.getByText(/אין בספר טבלה לאקלים יבש, הררי.*אקלים ממוזג, הררי/)).toBeInTheDocument();
    expect(screen.getByText('התאמה לישראל: חלשה (הערכה שלנו)')).toBeInTheDocument();
  });

  it('names both tables of the transition zone and says the zone is our estimate', () => {
    const alternate = { ...basisResponse.basis.distance, climate: 'temperate' };
    const transition = { alternate, scale: 0.8, zone: { origin: 'estimate' as const, reason: 'בין 200 ל־400 מ״מ' } };
    const response = { ...basisResponse, basis: { ...basisResponse.basis, transition } };
    render(<BasisPanel info={{ ...info, basis: response }} onClose={() => undefined} />);
    expect(screen.getByText(/הסיכוי הגבוה מבין שתי הטבלאות: אקלים יבש, הררי ואקלים ממוזג, הררי/)).toBeInTheDocument();
    expect(screen.getByText(/הערכה שלנו: בין 200 ל־400 מ״מ/)).toBeInTheDocument();
  });

  it('closes', () => {
    const onClose = vi.fn();
    render(<BasisPanel info={info} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(onClose).toHaveBeenCalled();
  });
});
