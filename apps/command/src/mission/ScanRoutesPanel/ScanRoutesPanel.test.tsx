import { fireEvent, render, screen } from '@testing-library/react';
import type { ScanRoute } from '@trace/schemas';
import { formatCallsign } from '@trace/domain';
import { describe, expect, it, vi } from 'vitest';
import { participants, polygonA } from '../fixtures';
import { ScanRoutesPanel, type ScanRoutesPlan } from '.';

const assigned = participants.map((p) => ({ ...p, status: 'assigned' as const, polygonId: polygonA.id }));
const [dana, omer] = assigned;
const route = (participantId: string): ScanRoute => ({
  participantId,
  route: {
    type: 'MultiLineString',
    coordinates: [
      [
        [35.1, 31.7],
        [35.1, 31.71],
      ],
    ],
  },
  walkSeconds: 1500,
  lengthMeters: 2400,
  meanGradePercent: 6.4,
});
const routes = [route(dana?.id ?? ''), route(omer?.id ?? '')];
const draft = { polygonId: polygonA.id, spacingMeters: 25, routes, blockedShare: 0, unknownShare: 0, coveredShare: 0 };
const approved = {
  polygonId: polygonA.id,
  spacingMeters: 25,
  approvedAt: '2026-12-23T20:00:00.000Z',
  stale: false,
  routes,
};

const planOf = (change: Partial<ScanRoutesPlan> = {}): ScanRoutesPlan => ({
  saved: undefined,
  loading: false,
  loadFailed: false,
  draft: null,
  busy: false,
  error: null,
  propose: vi.fn(),
  swap: vi.fn(),
  approve: vi.fn(),
  cancel: vi.fn(),
  ...change,
});

describe('ScanRoutesPanel', () => {
  it('offers a split once searchers are assigned, and asks for a proposal with the land cover spacing', () => {
    const plan = planOf();
    render(<ScanRoutesPanel plan={plan} assigned={assigned} canEdit />);
    fireEvent.click(screen.getByRole('button', { name: 'חלק למסלולים' }));
    expect(plan.propose).toHaveBeenCalledWith();
  });

  it('offers a route to a single searcher too', () => {
    render(<ScanRoutesPanel plan={planOf()} assigned={assigned.slice(0, 1)} canEdit />);
    expect(screen.getByRole('button', { name: 'חלק למסלולים' })).toBeTruthy();
  });

  it('explains why there is no split with no searcher', () => {
    render(<ScanRoutesPanel plan={planOf()} assigned={[]} canEdit />);
    expect(screen.queryByRole('button', { name: 'חלק למסלולים' })).toBeNull();
    expect(screen.getByText(/לפחות מחפש אחד/)).toBeTruthy();
  });

  it('shows each route of a proposal, swaps two searchers and approves', () => {
    const plan = planOf({ draft });
    render(<ScanRoutesPanel plan={plan} assigned={assigned} canEdit />);
    expect(screen.getAllByText('2.4 ק״מ · 25 דק׳ הליכה · שיפוע 6%')).toHaveLength(2);
    fireEvent.click(
      screen.getByRole('button', {
        name: `החלף מסלולים בין ${formatCallsign(dana?.callsign ?? 0)} ${dana?.name} ל־${formatCallsign(omer?.callsign ?? 0)} ${omer?.name}`,
      }),
    );
    expect(plan.swap).toHaveBeenCalledWith(0, 1);
    fireEvent.click(screen.getByRole('button', { name: 'אשר ושלח' }));
    expect(plan.approve).toHaveBeenCalled();
  });

  it('asks for a new proposal with a spacing the commander typed', () => {
    const plan = planOf({ draft });
    render(<ScanRoutesPanel plan={plan} assigned={assigned} canEdit />);
    const field = screen.getByRole('textbox', { name: /מרווח בין פסים/ });
    fireEvent.change(field, { target: { value: '40' } });
    fireEvent.click(screen.getByRole('button', { name: 'הצע מחדש' }));
    expect(plan.propose).toHaveBeenCalledWith(40);
  });

  it('blocks the approval while an assigned searcher is Offline (decision 86)', () => {
    const offline = assigned.map((p, i) => (i === 1 ? { ...p, offline: true } : p));
    render(<ScanRoutesPanel plan={planOf({ draft })} assigned={offline} canEdit />);
    expect(screen.getByRole('status').textContent).toContain('לא מקוון');
    const approve = screen.getByRole('button', { name: 'אשר ושלח' });
    expect(approve.hasAttribute('disabled')).toBe(true);
    expect(approve.getAttribute('aria-describedby')).toBe(screen.getByRole('status').id);
  });

  it('marks approved routes as not current after a change, and offers a new split', () => {
    render(<ScanRoutesPanel plan={planOf({ saved: { ...approved, stale: true } })} assigned={assigned} canEdit />);
    expect(screen.getByText('לא עדכני')).toBeTruthy();
    expect(screen.getByText(/2 מסלולים נשלחו/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'חלק מחדש' })).toBeTruthy();
  });

  it('only shows the approved routes when the mission is not active', () => {
    render(<ScanRoutesPanel plan={planOf({ saved: approved, draft })} assigned={assigned} canEdit={false} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText(/2 מסלולים נשלחו/)).toBeTruthy();
  });

  it('waits for the approved routes before offering a split, and says when they failed to load', () => {
    const { rerender } = render(<ScanRoutesPanel plan={planOf({ loading: true })} assigned={assigned} canEdit />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<ScanRoutesPanel plan={planOf({ loadFailed: true })} assigned={assigned} canEdit />);
    expect(screen.getByText(/לא הצלחנו לטעון/)).toBeTruthy();
  });

  it('moves focus to the section title when a proposal opens', () => {
    const { rerender } = render(<ScanRoutesPanel plan={planOf()} assigned={assigned} canEdit />);
    rerender(<ScanRoutesPanel plan={planOf({ draft })} assigned={assigned} canEdit />);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'מסלולי סריקה' }));
  });

  it('says nothing about the ground when all of it is walkable and known', () => {
    render(<ScanRoutesPanel plan={planOf({ draft })} assigned={assigned} canEdit />);
    expect(screen.queryByText(/לא ייספר כנסרק/)).toBeNull();
    expect(screen.queryByText(/אין נתוני שטח/)).toBeNull();
  });

  it('tells how much of the polygon gets no route and is not counted as searched (#974)', () => {
    const plan = planOf({ draft: { ...draft, blockedShare: 0.124 } });
    render(<ScanRoutesPanel plan={plan} assigned={assigned} canEdit />);
    expect(screen.getByText(/12% מהפוליגון.*לא קיבל מסלול ולא ייספר כנסרק/)).toBeTruthy();
  });

  it('says how much of the polygon was already searched and is left out (#1049)', () => {
    render(<ScanRoutesPanel plan={planOf({ draft: { ...draft, coveredShare: 0.3 } })} assigned={assigned} canEdit />);
    expect(screen.getByText(/30% מהפוליגון כבר נסרקו ולא נכללים/)).toBeTruthy();
  });

  it('warns that nothing was checked where there is no terrain data (#974)', () => {
    const some = planOf({ draft: { ...draft, unknownShare: 0.4 } });
    const { unmount } = render(<ScanRoutesPanel plan={some} assigned={assigned} canEdit />);
    expect(screen.getByText(/אין נתוני שטח ל־40% מהפוליגון/)).toBeTruthy();
    unmount();
    render(<ScanRoutesPanel plan={planOf({ draft: { ...draft, unknownShare: 1 } })} assigned={assigned} canEdit />);
    expect(screen.getByText(/אין נתוני שטח לפוליגון: המסלול לא נבדק/)).toBeTruthy();
  });
});
