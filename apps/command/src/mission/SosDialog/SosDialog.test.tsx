import { act, fireEvent, render as plainRender, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryWrapper, stubSeenServer } from '../../testing/seenServer';
import { mission, sosActive, sosClosed } from '../fixtures';
import * as alarm from '../sosAlarm';
import { SosDialog } from '.';

const play = vi.spyOn(alarm, 'playSosAlarm');
const render = (ui: ReactElement) => plainRender(ui, { wrapper: QueryWrapper });

describe('SosDialog', () => {
  let server: ReturnType<typeof stubSeenServer>;
  beforeEach(() => {
    play.mockImplementation(() => {});
    server = stubSeenServer();
  });
  afterEach(() => {
    vi.useRealTimers();
    play.mockReset();
  });

  it('blocks the screen with the active SOS: who, where, what they wrote, and sounds', async () => {
    render(<SosDialog missionId={mission.id} sos={[sosActive, sosClosed]} onOpen={vi.fn()} />);
    const dialog = await screen.findByRole('alertdialog', { name: 'SOS חדש' });
    expect(dialog).toHaveTextContent('דנה כהן');
    expect(dialog).toHaveTextContent('ואדי צפוני');
    expect(dialog).toHaveTextContent('נפלתי, כאב ברגל');
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('shows nothing without an active SOS, or while they are not loaded', async () => {
    const { rerender } = render(<SosDialog missionId={mission.id} sos={[sosClosed]} onOpen={vi.fn()} />);
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    rerender(<SosDialog missionId={mission.id} sos={undefined} onOpen={vi.fn()} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(play).not.toHaveBeenCalled();
  });

  it('cannot be closed with Escape, only by acknowledging, and does not come back after a reload', async () => {
    const { unmount } = render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={vi.fn()} />);
    fireEvent.keyDown(await screen.findByRole('alertdialog'), { key: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'ראיתי' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(server.sosAcks.has(sosActive.id)).toBe(true));
    expect(server.posts).toEqual([{ missionId: mission.id, kind: 'sos_ack', ids: [sosActive.id] }]);
    unmount();
    render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={vi.fn()} />);
    await waitFor(() => expect(server.posts).toHaveLength(1));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('does not ask again for an SOS acknowledged in another browser, and does not sound', async () => {
    stubSeenServer({ sosAcks: [sosActive.id] });
    render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={vi.fn()} />);
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(play).not.toHaveBeenCalled();
  });

  it('shows the SOS when the server cannot say what was acknowledged', async () => {
    stubSeenServer({ fail: true });
    render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={vi.fn()} />);
    expect(await screen.findByRole('alertdialog', { name: 'SOS חדש' })).toBeInTheDocument();
  });

  it('opens the SOS screen and acknowledges', async () => {
    const onOpen = vi.fn();
    render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={onOpen} />);
    fireEvent.click(await screen.findByRole('button', { name: 'פתח SOS' }));
    expect(onOpen).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('shows the next SOS after the first is acknowledged', async () => {
    const second = { ...sosActive, id: 'second', sender: { ...sosActive.sender, name: 'מיכל פרץ', callsign: 9 } };
    render(<SosDialog missionId={mission.id} sos={[second, sosActive]} onOpen={vi.fn()} />);
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('מיכל פרץ');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('SOS · 2');
    fireEvent.click(screen.getByRole('button', { name: 'ראיתי' }));
    await waitFor(() => expect(screen.getByRole('alertdialog')).toHaveTextContent('דנה כהן'));
  });

  it('repeats the beeps until acknowledged, and not when the commander turned the sound off', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={vi.fn()} />);
    await screen.findByRole('alertdialog');
    act(() => void vi.advanceTimersByTime(20_000));
    expect(play).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByRole('checkbox', { name: 'צליל התראה' }));
    play.mockClear();
    act(() => void vi.advanceTimersByTime(60_000));
    expect(play).not.toHaveBeenCalled();
    expect(alarm.readSosSound()).toBe(false);
  });
});
