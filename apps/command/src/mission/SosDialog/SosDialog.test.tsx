import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mission, sosActive, sosClosed } from '../fixtures';
import * as alarm from '../sosAlarm';
import { SosDialog } from '.';

const play = vi.spyOn(alarm, 'playSosAlarm');

describe('SosDialog', () => {
  beforeEach(() => play.mockImplementation(() => {}));
  afterEach(() => {
    vi.useRealTimers();
    play.mockReset();
  });

  it('blocks the screen with the active SOS: who, where, what they wrote, and sounds', () => {
    render(<SosDialog missionId={mission.id} sos={[sosActive, sosClosed]} onOpen={vi.fn()} />);
    const dialog = screen.getByRole('alertdialog', { name: 'SOS חדש' });
    expect(dialog).toHaveTextContent('דנה כהן');
    expect(dialog).toHaveTextContent('ואדי צפוני');
    expect(dialog).toHaveTextContent('נפלתי, כאב ברגל');
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('shows nothing without an active SOS, or while they are not loaded', () => {
    const { rerender } = render(<SosDialog missionId={mission.id} sos={[sosClosed]} onOpen={vi.fn()} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    rerender(<SosDialog missionId={mission.id} sos={undefined} onOpen={vi.fn()} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(play).not.toHaveBeenCalled();
  });

  it('cannot be closed with Escape, only by acknowledging, and does not come back after a reload', () => {
    const { unmount } = render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={vi.fn()} />);
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'ראיתי' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    unmount();
    render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={vi.fn()} />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('opens the SOS screen and acknowledges', () => {
    const onOpen = vi.fn();
    render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'פתח SOS' }));
    expect(onOpen).toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('shows the next SOS after the first is acknowledged', () => {
    const second = { ...sosActive, id: 'second', sender: { ...sosActive.sender, name: 'מיכל פרץ', callsign: 9 } };
    render(<SosDialog missionId={mission.id} sos={[second, sosActive]} onOpen={vi.fn()} />);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('מיכל פרץ');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('SOS · 2');
    fireEvent.click(screen.getByRole('button', { name: 'ראיתי' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('דנה כהן');
  });

  it('repeats the beeps until acknowledged, and not when the commander turned the sound off', () => {
    vi.useFakeTimers();
    render(<SosDialog missionId={mission.id} sos={[sosActive]} onOpen={vi.fn()} />);
    act(() => void vi.advanceTimersByTime(20_000));
    expect(play).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByRole('checkbox', { name: 'צליל התראה' }));
    play.mockClear();
    act(() => void vi.advanceTimersByTime(60_000));
    expect(play).not.toHaveBeenCalled();
    expect(alarm.readSosSound()).toBe(false);
  });
});
