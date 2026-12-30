import { fireEvent, render, screen } from '@testing-library/react';
import type { Participant } from '@trace/schemas';
import { describe, expect, it, vi } from 'vitest';
import { participants, polygonA, polygonB } from '../fixtures';
import { planAssignment } from '../smartAssignment';
import { SmartAssignmentDialog, type SmartAssignmentDialogProps } from '.';

const [dana, michal] = participants as [Participant, Participant];
const waiting: Participant = { ...michal, status: 'available', polygonId: null, taskStatus: null };
const everyone = [dana, waiting];
const polygons = [polygonA, polygonB];
const plan = planAssignment({
  selected: new Set([waiting.id]),
  participants: everyone,
  polygons,
  terrain: undefined,
  priorities: new Map(),
  activeSos: new Set(),
  pendingMoves: new Map(),
  now: new Date('2026-10-03T12:00:00.000Z'),
});

describe('SmartAssignmentDialog', () => {
  it('sends nothing until approved, then only the changes', () => {
    const onApprove = vi.fn();
    render(
      <SmartAssignmentDialog
        plan={plan}
        participants={everyone}
        polygons={polygons}
        onApprove={onApprove}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole('list', { name: 'הצעת השיבוץ' })).toHaveTextContent(waiting.name);
    expect(onApprove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'אישור ושליחה (1)' }));
    expect(onApprove).toHaveBeenCalledWith([{ participantId: waiting.id, polygonId: polygonB.id }]);
  });

  it('can leave a searcher out of the approval', () => {
    render(
      <SmartAssignmentDialog
        plan={plan}
        participants={everyone}
        polygons={polygons}
        onApprove={() => {}}
        onClose={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`אזור ל${waiting.name}`) }));
    fireEvent.click(screen.getByRole('option', { name: 'בלי שינוי' }));
    expect(screen.getByRole('button', { name: 'אין שינויים' })).toBeDisabled();
  });

  it('does not send back a searcher who was moved since the proposal, and does not send to a closed area', () => {
    const onApprove = vi.fn();
    const view = (patch: Partial<SmartAssignmentDialogProps>) => (
      <SmartAssignmentDialog
        plan={plan}
        participants={everyone}
        polygons={polygons}
        onApprove={onApprove}
        onClose={() => {}}
        {...patch}
      />
    );
    const { rerender } = render(view({}));
    rerender(view({ participants: [dana, { ...waiting, status: 'assigned', polygonId: polygonA.id }] }));
    expect(screen.getByRole('button', { name: 'אין שינויים' })).toBeDisabled();
    expect(screen.getByText(/שובץ מחדש מאז ההצעה/)).toBeInTheDocument();
    rerender(view({ polygons: [polygonA, { ...polygonB, status: 'completed' }] }));
    expect(screen.getByText(/האזור נסגר/)).toBeInTheDocument();
  });
});
