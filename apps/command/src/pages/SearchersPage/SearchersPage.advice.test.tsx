import type { Participant, PolygonTerrain } from '@trace/schemas';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { assignmentAdvice } from '../../mission/assignmentAdvice';
import { participants, polygonA, polygonB } from '../../mission/fixtures';
import { SearchersPage } from '.';

const [, michal] = participants as [Participant, Participant];
const waiting = (patch: Partial<Participant>): Participant => ({ ...michal, ...patch });
const profile: Participant['fieldProfile'] = {
  fitness: 'high',
  experience: 'rescue_unit',
  skills: ['navigation', 'drone', 'riding'],
  equipment: [],
  organization: null,
  links: [],
  note: null,
  updatedAt: '2026-12-25T10:00:00.000Z',
};
const terrain: PolygonTerrain[] = [
  { polygonId: polygonA.id, slope: { meanDeg: 3, maxDeg: 8 }, landCover: 'grass' },
  { polygonId: polygonB.id, slope: { meanDeg: 24, maxDeg: 38 }, landCover: 'tree' },
];
const polygons = [polygonA, polygonB];
const adviceOf = (people: Participant[], data: PolygonTerrain[] | null = terrain) =>
  assignmentAdvice({ polygons, participants: people, terrain: data ?? undefined, priorities: new Map() });
const show = (person: Participant, data?: PolygonTerrain[] | null) =>
  render(
    <SearchersPage
      participants={[person]}
      polygons={polygons}
      loadFailed={false}
      onRetry={vi.fn()}
      onAssign={vi.fn()}
      advice={adviceOf([person], data)}
    />,
  );
const open = (person: Participant) =>
  fireEvent.click(screen.getByRole('button', { name: `שבץ לפוליגון: ${person.name}` }));

describe('assigning by profile (UC-C26)', () => {
  it('shows the profile in short under the name in the row', () => {
    show(waiting({ fieldProfile: profile }));
    expect(screen.getByText('כושר גבוה · חבר ביחידת חילוץ · ניווט, רחפן, ועוד 1')).toBeTruthy();
  });

  it('says there is no profile, and lists the areas as they come with no score', () => {
    const person = waiting({ fieldProfile: null });
    show(person);
    expect(screen.getByText('אין פרופיל')).toBeTruthy();
    open(person);
    const items = screen.getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual([polygonA.name, polygonB.name]);
  });

  it('lists the areas best first, each with the reason in words', () => {
    const person = waiting({ fieldProfile: profile });
    show(person);
    open(person);
    const items = screen.getAllByRole('menuitem');
    expect(items.map((item) => within(item).getByText(/ואדי|פוליגון/).textContent)).toEqual([
      polygonB.name,
      polygonA.name,
    ]);
    expect(items[0]?.textContent).toContain('מתאים: שטח תלול, כושר גבוה');
    expect(items[1]?.textContent).toContain('שטח פתוח, רחפן');
  });

  it('puts the lower fit last and warns, and the assignment still works', () => {
    const person = waiting({ fieldProfile: { ...profile, fitness: 'low', experience: null, skills: [] } });
    const onAssign = vi.fn();
    render(
      <SearchersPage
        participants={[person]}
        polygons={polygons}
        loadFailed={false}
        onRetry={vi.fn()}
        onAssign={onAssign}
        advice={adviceOf([person])}
      />,
    );
    open(person);
    const [first, second] = screen.getAllByRole('menuitem') as [HTMLElement, HTMLElement];
    expect(first.textContent).toContain(polygonA.name);
    expect(second.textContent).toContain('פחות מתאים: שטח תלול, כושר נמוך');
    fireEvent.click(second);
    expect(onAssign).toHaveBeenCalledWith(person.id, polygonB.id);
  });

  it('says what is missing when there is no terrain data, and still advises by the skills', () => {
    const person = waiting({ fieldProfile: { ...profile, skills: ['first_aid'], fitness: null, experience: null } });
    show(person, null);
    open(person);
    const [first] = screen.getAllByRole('menuitem') as [HTMLElement];
    expect(first.textContent).toContain('אין עדיין עזרה ראשונה באזור');
  });

  it('names the missing data when nothing else can be said', () => {
    const person = waiting({ fieldProfile: { ...profile, skills: [], fitness: 'medium', experience: null } });
    show(person, null);
    open(person);
    expect(screen.getAllByRole('menuitem')[0]?.textContent).toContain('אין נתוני שטח, אין מפת הסתברות');
  });
});
