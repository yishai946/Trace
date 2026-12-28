import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ProbabilityInfo } from './info';
import { ProbabilityOverlay } from './index';
import { ProbabilityNotices } from './ProbabilityNotices';
import { ProbabilityTools } from './ProbabilityTools';
import { ProbabilityTooltip } from './ProbabilityTooltip';

const info: ProbabilityInfo = {
  hasMap: true,
  updating: false,
  version: 1,
  origin: [34.78, 32.08],
  notices: [],
  radius95Meters: 1000,
  rangeRadiusMeters: 1200,
  rowProbability: 0.03,
  basis: null,
  calculatedAt: null,
  updatedAt: null,
  searchedShare: null,
};

describe('ProbabilityNotices', () => {
  it('shows what is wrong with the map, and no key or explanation', () => {
    render(<ProbabilityNotices info={{ ...info, notices: [{ kind: 'warning', text: 'המפה לא עדכנית' }] }} />);
    expect(screen.getByText('המפה לא עדכנית')).toBeInTheDocument();
    expect(screen.queryByText(/עדיפות חיפוש יחסית|ROW|Containment/)).toBeNull();
  });

  it('shows nothing when there is nothing to say', () => {
    const { container } = render(<ProbabilityNotices info={info} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ProbabilityTools', () => {
  it('turns inspecting and the details on and off by button, which are reachable by keyboard', () => {
    const onInspectingChange = vi.fn();
    const onDetailsChange = vi.fn();
    render(
      <ProbabilityTools
        inspecting={false}
        onInspectingChange={onInspectingChange}
        detailsOpen={false}
        onDetailsChange={onDetailsChange}
      />,
    );
    const inspect = screen.getByRole('button', { name: 'בדיקת אזור' });
    expect(inspect).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(inspect);
    expect(onInspectingChange).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('button', { name: 'פרטי החישוב' }));
    expect(onDetailsChange).toHaveBeenCalledWith(true);
  });
});

describe('ProbabilityTooltip', () => {
  it('shows the chance the whole area holds and its size, and nothing about a single cell', () => {
    const { container } = render(
      <ProbabilityTooltip cell={{ x: 10, y: 20, p: 0.2468, areaSquareMeters: 2_300_000 }} />,
    );
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getByText('2.3 קמ״ר')).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/עדיפות|ספר|הערכה/);
  });
});

describe('ProbabilityOverlay', () => {
  const view = { heat: true, containment: true, opacity: 0.8 };
  const overlay = (heat: boolean) => (
    <ProbabilityOverlay mapRef={{ current: null }} ready={false} info={info} view={{ ...view, heat }} />
  );

  it('keeps inspecting off until asked, ends it with Escape, and disables it while the heat is off', () => {
    const { rerender } = render(overlay(true));
    const inspect = screen.getByRole('button', { name: 'בדיקת אזור' });
    fireEvent.click(inspect);
    expect(inspect).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(inspect).toHaveAttribute('aria-pressed', 'false');
    rerender(overlay(false));
    expect(screen.getByRole('button', { name: 'בדיקת אזור' })).toBeDisabled();
  });

  it('opens and closes the details', () => {
    render(overlay(true));
    fireEvent.click(screen.getByRole('button', { name: 'פרטי החישוב' }));
    expect(screen.getByRole('region', { name: 'פרטי החישוב' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(screen.queryByRole('region', { name: 'פרטי החישוב' })).toBeNull();
  });
});
