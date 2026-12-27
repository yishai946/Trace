import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProbabilityInfo } from './info';
import { ProbabilityLegend } from './ProbabilityLegend';
import { ProbabilityTooltip } from './ProbabilityTooltip';

const info: ProbabilityInfo = {
  hasMap: true,
  notices: [],
  radius95Meters: 1000,
  rangeRadiusMeters: 1200,
  rowProbability: 0.03,
  tierMinimums: { veryHigh: 0.005, high: 0.002, medium: 0.0005 },
  terrainCases: 120,
  basis: null,
  calculatedAt: null,
  updatedAt: null,
  searchedShare: null,
};

describe('ProbabilityLegend', () => {
  it('shows the priority tiers and ROW as a relative priority, not the missing person place', () => {
    render(<ProbabilityLegend info={info} heat />);
    expect(screen.getByText('עדיפות חיפוש יחסית')).toBeInTheDocument();
    for (const tier of ['נמוכה', 'בינונית', 'גבוהה', 'גבוהה מאוד']) expect(screen.getByText(tier)).toBeInTheDocument();
    expect(screen.getByText(/ROW/)).toHaveTextContent('3%');
    expect(screen.getByText(/הערכה שלנו/)).toBeInTheDocument();
  });

  it('keeps its notices when the heat is off, and shows no key', () => {
    render(
      <ProbabilityLegend info={{ ...info, notices: [{ kind: 'warning', text: 'המפה לא עדכנית' }] }} heat={false} />,
    );
    expect(screen.getByText('המפה לא עדכנית')).toBeInTheDocument();
    expect(screen.queryByText('עדיפות חיפוש יחסית')).toBeNull();
  });

  it('explains the colors by the Containment areas', () => {
    render(<ProbabilityLegend info={info} heat />);
    expect(screen.getByText(/הצבע לפי קווי ה־Containment/)).toBeInTheDocument();
  });

  it('offers "what is this based on" when it can open it', () => {
    render(<ProbabilityLegend info={info} heat onBasis={() => undefined} />);
    expect(screen.getByRole('button', { name: 'על מה זה מבוסס' })).toBeInTheDocument();
  });

  it('shows nothing without a map or a notice', () => {
    const { container } = render(<ProbabilityLegend info={{ ...info, hasMap: false }} heat />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ProbabilityTooltip', () => {
  const cell = { x: 10, y: 20, p: 0.0123, weight: 1.5, estimate: false };

  it('shows the chance of the area, its tier, and the terrain weight with the number of cases', () => {
    render(<ProbabilityTooltip cell={cell} info={info} />);
    expect(screen.getByText('סיכוי באזור הזה: 1.2%')).toBeInTheDocument();
    expect(screen.getByText('עדיפות: גבוהה מאוד · בתוך אזור 50%')).toBeInTheDocument();
    expect(screen.getByText(/מעלה את הסיכוי פי 1.50 \(לפי 120 מקרים בספר\)/)).toBeInTheDocument();
  });

  it('says that a cell below the 95% area is outside it', () => {
    render(<ProbabilityTooltip cell={{ ...cell, p: 0 }} info={info} />);
    expect(screen.getByText('עדיפות: נמוכה · מחוץ לאזור 95%')).toBeInTheDocument();
  });

  it('names the fit of the table to Israel as our own rating', () => {
    const basis = { basis: { distance: { israelFit: 'medium' } } } as ProbabilityInfo['basis'];
    render(<ProbabilityTooltip cell={cell} info={{ ...info, basis }} />);
    expect(screen.getByText('התאמה לישראל: בינונית (הערכה שלנו)')).toBeInTheDocument();
  });

  it('marks a cell past the book range as our own estimate, and says nothing of a weight of 1', () => {
    render(<ProbabilityTooltip cell={{ ...cell, weight: 1, estimate: true }} info={info} />);
    expect(screen.getByText(/הערכה שלנו/)).toBeInTheDocument();
    expect(screen.queryByText(/פי/)).toBeNull();
  });
});
