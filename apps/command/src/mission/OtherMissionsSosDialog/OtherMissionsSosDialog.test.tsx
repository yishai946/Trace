import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sosActive } from '../fixtures';
import * as alarm from '../sosAlarm';
import { OtherMissionsSosDialog } from '.';

const play = vi.spyOn(alarm, 'playSosAlarm');
const OTHER_MISSION = '00000000-0000-4000-8000-000000000002';
const inOther = {
  ...sosActive,
  id: 'other-sos',
  missionId: OTHER_MISSION,
  sender: { ...sosActive.sender, name: 'מיכל פרץ', callsign: 9 },
};

describe('OtherMissionsSosDialog', () => {
  beforeEach(() => {
    localStorage.clear();
    play.mockImplementation(() => {});
  });
  afterEach(() => play.mockReset());

  it('blocks the screen with an SOS from a mission that is not open, and says which mission', () => {
    render(<OtherMissionsSosDialog sos={[inOther]} missionNames={{ [OTHER_MISSION]: 'מסע 0413' }} onOpen={vi.fn()} />);
    const dialog = screen.getByRole('alertdialog', { name: 'SOS חדש' });
    expect(dialog).toHaveTextContent('מיכל פרץ');
    expect(dialog).toHaveTextContent('מסע 0413');
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('shows nothing without an active SOS, or while they are not loaded', () => {
    const { rerender } = render(<OtherMissionsSosDialog sos={[]} missionNames={{}} onOpen={vi.fn()} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    rerender(<OtherMissionsSosDialog sos={undefined} missionNames={{}} onOpen={vi.fn()} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('opens the mission of the SOS and does not ask again after the reload', () => {
    const onOpen = vi.fn();
    const { unmount } = render(<OtherMissionsSosDialog sos={[inOther]} missionNames={{}} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'פתח SOS' }));
    expect(onOpen).toHaveBeenCalledWith(OTHER_MISSION);
    unmount();
    render(<OtherMissionsSosDialog sos={[inOther]} missionNames={{}} onOpen={onOpen} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('goes on to the SOS of another mission after one is acknowledged', () => {
    const third = { ...inOther, id: 'third', missionId: '00000000-0000-4000-8000-000000000003' };
    render(<OtherMissionsSosDialog sos={[inOther, third]} missionNames={{}} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'ראיתי' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'ראיתי' })));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
