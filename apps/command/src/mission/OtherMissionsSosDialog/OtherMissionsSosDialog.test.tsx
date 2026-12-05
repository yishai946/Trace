import { fireEvent, render as plainRender, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryWrapper, stubSeenServer } from '../../testing/seenServer';
import { sosActive } from '../fixtures';
import * as alarm from '../sosAlarm';
import { OtherMissionsSosDialog } from '.';

const play = vi.spyOn(alarm, 'playSosAlarm');
const render = (ui: ReactElement) => plainRender(ui, { wrapper: QueryWrapper });
const OTHER_MISSION = '00000000-0000-4000-8000-000000000002';
const inOther = {
  ...sosActive,
  id: 'other-sos',
  missionId: OTHER_MISSION,
  sender: { ...sosActive.sender, name: 'מיכל פרץ', callsign: 9 },
};

describe('OtherMissionsSosDialog', () => {
  beforeEach(() => {
    stubSeenServer();
    play.mockImplementation(() => {});
  });
  afterEach(() => play.mockReset());

  it('blocks the screen with an SOS from a mission that is not open, and says which mission', async () => {
    render(<OtherMissionsSosDialog sos={[inOther]} missionNames={{ [OTHER_MISSION]: 'מסע 0413' }} onOpen={vi.fn()} />);
    const dialog = await screen.findByRole('alertdialog', { name: 'SOS חדש' });
    expect(dialog).toHaveTextContent('מיכל פרץ');
    expect(dialog).toHaveTextContent('מסע 0413');
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('shows nothing without an active SOS, or while they are not loaded', async () => {
    const { rerender } = render(<OtherMissionsSosDialog sos={[]} missionNames={{}} onOpen={vi.fn()} />);
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    rerender(<OtherMissionsSosDialog sos={undefined} missionNames={{}} onOpen={vi.fn()} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('opens the mission of the SOS and does not ask again after the reload', async () => {
    const server = stubSeenServer();
    const onOpen = vi.fn();
    const { unmount } = render(<OtherMissionsSosDialog sos={[inOther]} missionNames={{}} onOpen={onOpen} />);
    fireEvent.click(await screen.findByRole('button', { name: 'פתח SOS' }));
    expect(onOpen).toHaveBeenCalledWith(OTHER_MISSION);
    await waitFor(() =>
      expect(server.posts).toEqual([{ missionId: OTHER_MISSION, kind: 'sos_ack', ids: ['other-sos'] }]),
    );
    unmount();
    render(<OtherMissionsSosDialog sos={[inOther]} missionNames={{}} onOpen={onOpen} />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('does not ask for an SOS acknowledged in another browser', async () => {
    stubSeenServer({ sosAcks: ['other-sos'] });
    render(<OtherMissionsSosDialog sos={[inOther]} missionNames={{}} onOpen={vi.fn()} />);
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(play).not.toHaveBeenCalled();
  });

  it('goes on to the SOS of another mission after one is acknowledged', async () => {
    const third = { ...inOther, id: 'third', missionId: '00000000-0000-4000-8000-000000000003' };
    render(<OtherMissionsSosDialog sos={[inOther, third]} missionNames={{}} onOpen={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'ראיתי' }));
    await waitFor(() => expect(screen.getByRole('alertdialog')).toHaveTextContent('SOS'));
    fireEvent.click(await screen.findByRole('button', { name: 'ראיתי' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });
});
