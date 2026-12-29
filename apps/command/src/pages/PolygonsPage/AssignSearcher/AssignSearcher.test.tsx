import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AssignSearcher, type AreaAssignment } from '.';
import { participants, polygonA, polygonB } from '../../../mission/fixtures';
import { assignOptions } from './options';

const [assigned, waiting] = participants as [(typeof participants)[number], (typeof participants)[number]];

const open = (overrides: Partial<AreaAssignment> = {}, polygon = polygonB) => {
  const onAssign = vi.fn();
  render(
    <AssignSearcher
      polygon={polygon}
      assignment={{ onAssign, participants, polygons: [polygonA, polygonB], ...overrides }}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: `שבץ מחפש ל${polygon.name}` }));
  return onAssign;
};
const options = () => within(screen.getByRole('list')).getAllByRole('button');

describe('AssignSearcher', () => {
  it('offers the waiting searchers first, then those who would move, and assigns the one picked', () => {
    const onAssign = open();
    expect(options()[0]?.textContent).toContain(waiting.name);
    expect(options()[1]?.textContent).toContain(`עובר מ${polygonA.name}`);
    fireEvent.click(options()[0] as HTMLElement);
    expect(onAssign).toHaveBeenCalledWith(waiting.id, polygonB.id);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leaves out who is already in the area and narrows by name', () => {
    open({}, polygonA);
    expect(screen.queryByText(assigned.name)).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'אין כזה' } });
    expect(screen.getByText('לא נמצאו מחפשים')).toBeTruthy();
  });

  it('does not move an offline searcher (decision 86)', () => {
    open({ participants: [{ ...assigned, offline: true }] });
    expect(options()[0]).toBeDisabled();
    expect(screen.getByText('לא מקוון, אפשר להעביר כשיתחבר')).toBeTruthy();
  });

  it('says that assigning brings a completed area back, and when nobody can be assigned', () => {
    open({ participants: [] }, { ...polygonB, status: 'completed' });
    expect(screen.getByText('שיבוץ יחזיר את האזור לפעיל.')).toBeTruthy();
    expect(screen.getByText('אין מחפשים לשיבוץ.')).toBeTruthy();
  });

  it('waits without a connection', () => {
    render(<AssignSearcher polygon={polygonB} assignment={{ participants, polygons: [polygonB] }} />);
    expect(screen.getByRole('button', { name: `שבץ מחפש ל${polygonB.name}` })).toBeDisabled();
  });

  it('leaves out searchers who ended their activity', () => {
    expect(assignOptions(polygonB.id, [{ ...waiting, status: 'ended' }], [])).toEqual([]);
  });
});
