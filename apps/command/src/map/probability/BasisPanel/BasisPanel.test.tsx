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
    direction: null,
    timeLimit: null,
    clues: [],
    parametersVersion: 'v1',
  },
};

const info: ProbabilityInfo = {
  hasMap: true,
  updating: false,
  version: 1,
  origin: [34.78, 32.08],
  notices: [],
  radius95Meters: 9700,
  rangeRadiusMeters: 11640,
  rowProbability: 0.05,
  basis: basisResponse,
  calculatedAt: '2026-12-25T10:00:00.000Z',
  updatedAt: '2026-12-25T11:00:00.000Z',
  searchedShare: 0.12,
};

describe('BasisPanel', () => {
  it('names the category, the distances and the ground that raises the chance, with no multipliers', () => {
    const { container } = render(<BasisPanel info={info} onClose={() => undefined} />);
    expect(screen.getByText(/מטייל · אקלים יבש, הררי/)).toBeInTheDocument();
    expect(screen.getByText('עד 9.7 ק״מ')).toBeInTheDocument();
    expect(screen.getByText('יער')).toBeInTheDocument();
    expect(screen.queryByText(/דרכים/)).toBeNull();
    expect(container).not.toHaveTextContent(/עמוד|מקרים|הערכה שלנו|פי [0-9]|התאמה לישראל|בספר/);
  });

  it('names up to three grounds that raise the chance, the strongest first, and no catch-all ground', () => {
    const weight = (multiplier: number) => ({ multiplier, bookShare: 0.1, localShare: 0.1 });
    const classes = {
      shrub: weight(2),
      ground: weight(6),
      rock: weight(5),
      road: weight(1.2),
      water: weight(3),
      field: weight(0.4),
    };
    const terrain = { ...basisResponse.basis.terrain, classes };
    const response = { ...basisResponse, basis: { ...basisResponse.basis, terrain } };
    render(<BasisPanel info={{ ...info, basis: response }} onClose={() => undefined} />);
    expect(screen.getByText('סלעים, מים, שיחים וסבך')).toBeInTheDocument();
  });

  it('says how much was searched, with one line of source', () => {
    render(<BasisPanel info={info} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole('tab', { name: 'עדכון ומקור' }));
    expect(screen.getByText(/הוריד כ־12% מההסתברות/)).toBeInTheDocument();
    expect(screen.getByText(/Koester/)).toBeInTheDocument();
  });

  it('warns, naming no ground, when the map was made without terrain data', () => {
    const terrain = { ...basisResponse.basis.terrain, status: 'missing' as const };
    const missing = { ...basisResponse, basis: { ...basisResponse.basis, terrain } };
    render(<BasisPanel info={{ ...info, basis: missing }} onClose={() => undefined} />);
    expect(screen.getByText(/המפה לפי מרחק בלבד/)).toBeInTheDocument();
    expect(screen.queryByText('יער')).toBeNull();
  });

  it('waits while the details load', () => {
    render(<BasisPanel info={{ ...info, basis: null }} onClose={() => undefined} />);
    expect(screen.getByText('הפרטים נטענים…')).toBeInTheDocument();
  });

  it('warns which data replaced the missing ones', () => {
    const replaced = { ...basisResponse.basis.distance, climate: 'temperate', selection: 'replaced' as const };
    const response = { ...basisResponse, basis: { ...basisResponse.basis, distance: replaced } };
    render(<BasisPanel info={{ ...info, basis: response }} onClose={() => undefined} />);
    expect(screen.getByText(/אין נתונים לאקלים יבש, הררי.*אקלים ממוזג, הררי/)).toBeInTheDocument();
  });

  it('names both climates of the transition zone in one line', () => {
    const alternate = { ...basisResponse.basis.distance, climate: 'temperate' };
    const transition = { alternate, scale: 0.8, zone: { origin: 'estimate' as const, reason: 'בין 200 ל־400 מ״מ' } };
    const response = { ...basisResponse, basis: { ...basisResponse.basis, transition } };
    render(<BasisPanel info={{ ...info, basis: response }} onClose={() => undefined} />);
    expect(screen.getByText(/אזור מעבר: שולבו אקלים יבש, הררי ואקלים ממוזג, הררי/)).toBeInTheDocument();
    expect(screen.queryByText(/בין 200 ל־400/)).toBeNull();
  });

  describe('the direction of travel (#944)', () => {
    const table = {
      climate: 'temperate',
      cases: 134,
      anglesDegrees: [2, 23, 64, 132] as [number, number, number, number],
      source: { printedPage: 185, pdfPage: 205 },
    };
    const withDirection = (direction: NonNullable<ProbabilityBasisResponse['basis']['direction']>) => ({
      ...info,
      basis: { ...basisResponse, basis: { ...basisResponse.basis, direction } },
    });
    const east = {
      source: 'travel_direction' as const,
      bearingDegrees: 90,
      table,
      selection: 'exact' as const,
      alternate: null,
    };

    it('says nothing when no direction was given', () => {
      render(<BasisPanel info={info} onClose={() => undefined} />);
      expect(screen.queryByText('כיוון')).toBeNull();
    });

    it('shows the direction only', () => {
      const { container } = render(<BasisPanel info={withDirection(east)} onClose={() => undefined} />);
      expect(screen.getByText('מזרח')).toBeInTheDocument();
      expect(container).not.toHaveTextContent(/זווית|עמוד|הערכה שלנו|מקרים/);
    });

    it('says that a category with no table only shows the direction', () => {
      render(<BasisPanel info={withDirection({ ...east, table: null, selection: null })} onClose={() => undefined} />);
      expect(screen.getByText(/לא משפיע על המפה בקטגוריה הזאת/)).toBeInTheDocument();
    });

    it('names a bearing to a destination', () => {
      const destination = { ...east, source: 'destination' as const, bearingDegrees: 76 };
      render(<BasisPanel info={withDirection(destination)} onClose={() => undefined} />);
      expect(screen.getByText('אל היעד: 76° מצפון')).toBeInTheDocument();
    });
  });

  it('closes', () => {
    const onClose = vi.fn();
    render(<BasisPanel info={info} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(onClose).toHaveBeenCalled();
  });
});
