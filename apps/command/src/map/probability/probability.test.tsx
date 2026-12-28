import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ProbabilityInfo } from './info';
import { ProbabilityOverlay } from './index';
import { ProbabilityNotices } from './ProbabilityNotices';
import { ProbabilityTools } from './ProbabilityTools';
import { ProbabilityTooltip } from './ProbabilityTooltip';

const info: ProbabilityInfo = {
  hasMap: true,
  notices: [],
  radius95Meters: 1000,
  rangeRadiusMeters: 1200,
  rowProbability: 0.03,
  tierMinimums: { veryHigh: 0.005, high: 0.002, medium: 0.0005 },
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

describe('closing a probability notice', () => {
  const missing = { kind: 'info', text: 'אין מפת הסתברות: חסר פרופיל הנעדר.', closable: true } as const;
  const stale = { kind: 'warning', text: 'המפה לא עדכנית' } as const;
  const notices = (missionId: string, ...list: ProbabilityInfo['notices']) => (
    <ProbabilityNotices info={{ ...info, missionId, notices: list }} />
  );
  const close = () => screen.getByRole('button', { name: 'סגור הודעה' });

  it('takes the message off the map, and it stays off when the map comes back to the screen', () => {
    const first = render(notices('mission-a', missing));
    fireEvent.click(close());
    expect(first.container).toBeEmptyDOMElement();
    first.unmount();
    expect(render(notices('mission-a', missing)).container).toBeEmptyDOMElement();
  });

  it('closes the message of that mission only', () => {
    const first = render(notices('mission-b', missing));
    fireEvent.click(close());
    first.unmount();
    render(notices('mission-c', missing));
    expect(screen.getByRole('status')).toHaveTextContent(missing.text);
  });

  it('shows the message again when its reason comes back', () => {
    const { rerender } = render(notices('mission-f', missing));
    fireEvent.click(close());
    rerender(notices('mission-f'));
    rerender(notices('mission-f', missing));
    expect(screen.getByRole('status')).toHaveTextContent(missing.text);
  });

  it('moves the focus to the map', () => {
    render(
      <>
        <canvas className="maplibregl-canvas" tabIndex={0} data-testid="map" />
        {notices('mission-g', missing)}
      </>,
    );
    close().focus();
    fireEvent.click(close());
    expect(screen.getByTestId('map')).toHaveFocus();
  });

  it('shows a different message of the same mission', () => {
    const { rerender } = render(notices('mission-d', missing));
    fireEvent.click(close());
    rerender(notices('mission-d', missing, { kind: 'info', text: 'מחשב את מפת ההסתברות…' }));
    expect(screen.getByRole('status')).toHaveTextContent('מחשב את מפת ההסתברות…');
  });

  it('has no close button on a warning or on a calculation going on', () => {
    render(notices('mission-e', stale, { kind: 'info', text: 'מחשב את מפת ההסתברות…' }));
    expect(screen.queryByRole('button')).toBeNull();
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
  const cell = { x: 10, y: 20, p: 0.0123 };

  it('shows the chance of the area and its priority, and nothing about how it came to be', () => {
    const { container } = render(<ProbabilityTooltip cell={cell} info={info} />);
    expect(screen.getByText('1.2%')).toBeInTheDocument();
    expect(screen.getByText('עדיפות גבוהה מאוד')).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/ספר|הערכה|פי /);
  });

  it('puts a cell below the 95% area in the lowest priority', () => {
    render(<ProbabilityTooltip cell={{ ...cell, p: 0 }} info={info} />);
    expect(screen.getByText('עדיפות נמוכה')).toBeInTheDocument();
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
