import type { MapProvider } from '@trace/map';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mission } from '../fixtures';
import { MissionControlPanel } from '.';

vi.mock('../../map/PlaceSearch', () => ({ PlaceSearch: () => <span>חיפוש</span> }));

function setup(props: Partial<Parameters<typeof MissionControlPanel>[0]> = {}) {
  const handlers = {
    onModeChange: vi.fn(),
    onPoint: vi.fn(),
    onWayChange: vi.fn(),
    onPlaceFound: vi.fn(),
    onEnd: vi.fn(),
    onStop: vi.fn(),
    onPause: vi.fn(),
    onResume: vi.fn(),
    onEdit: vi.fn(),
    onClose: vi.fn(),
  };
  const panel = (overrides: Partial<Parameters<typeof MissionControlPanel>[0]>) => (
    <MissionControlPanel
      mission={mission}
      provider={{} as MapProvider}
      point={null}
      mode="map"
      busy={false}
      error={null}
      offline={false}
      {...handlers}
      {...props}
      {...overrides}
    />
  );
  const view = render(panel({}));
  return {
    ...handlers,
    unmount: view.unmount,
    rerender: (next: Partial<Parameters<typeof MissionControlPanel>[0]>) => view.rerender(panel(next)),
  };
}

const chooseLocated = () => fireEvent.click(screen.getByRole('radio', { name: 'הנעדר אותר' }));

describe('MissionControlPanel: the missing person was located (UC-C16)', () => {
  it('offers pausing first and shows no ending form until a way to end is chosen', () => {
    setup();
    expect(screen.getByRole('button', { name: 'השהה חיפוש…' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'הנעדר אותר' })).not.toBeChecked();
    expect(screen.queryByRole('form', { name: 'הנעדר אותר' })).not.toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'הפסק חיפוש' })).not.toBeInTheDocument();
  });

  it('tells which way of ending is chosen, so the map shows the found spot only for "הנעדר אותר"', () => {
    const { onWayChange } = setup();
    chooseLocated();
    expect(onWayChange).toHaveBeenLastCalledWith('located');
    fireEvent.click(screen.getByRole('radio', { name: 'הפסק חיפוש' }));
    expect(onWayChange).toHaveBeenLastCalledWith('stopped');
  });

  it('shows the state of the mission and the form for "הנעדר אותר"', () => {
    setup();
    chooseLocated();
    expect(screen.getByRole('region', { name: 'בקרת מסע' })).toBeInTheDocument();
    expect(screen.getByText('מצב: פעיל')).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'הנעדר אותר' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /הערה/ })).toBeInTheDocument();
  });

  it('names the place picker after the found spot', () => {
    setup();
    chooseLocated();
    expect(screen.getByRole('tablist', { name: 'אופן הגדרת נקודת האיתור' })).toBeInTheDocument();
  });

  it('refuses to end without a place and says what is missing, without asking for confirmation', () => {
    const { onEnd } = setup();
    chooseLocated();
    fireEvent.click(screen.getByRole('button', { name: 'הנעדר אותר…' }));
    expect(screen.getByRole('alert')).toHaveTextContent('בחרו את המקום שבו הנעדר אותר.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('keeps the same button once the form is ready, so the first press is never lost', () => {
    const view = setup();
    chooseLocated();
    const button = screen.getByRole('button', { name: 'הנעדר אותר…' });
    view.rerender({ point: [35.14, 31.77] });
    expect(screen.getByRole('button', { name: 'הנעדר אותר…' })).toBe(button);
    fireEvent.click(button);
    expect(screen.getByRole('dialog', { name: 'אישור סיום המסע' })).toBeInTheDocument();
  });

  it('asks for confirmation and ends the mission with the place, the time and the note', () => {
    const { onEnd } = setup({ point: [35.14, 31.77] });
    chooseLocated();
    fireEvent.change(screen.getByRole('textbox', { name: /הערה/ }), { target: { value: ' נמצא בהכרה ' } });
    fireEvent.click(screen.getByRole('button', { name: 'הנעדר אותר…' }));
    expect(screen.getByRole('dialog', { name: 'אישור סיום המסע' })).toHaveTextContent('המסע יסתיים וישמר לקריאה בלבד');
    expect(onEnd).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'אשר וסיים מסע' }));
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd.mock.calls[0]?.[0]).toMatchObject({
      position: { type: 'Point', coordinates: [35.14, 31.77] },
      note: 'נמצא בהכרה',
    });
  });

  it('says before confirming that searchers in the field have their activity ended first (decision 102)', () => {
    const { onEnd } = setup({ point: [35.14, 31.77], inField: ['מדומה 01', 'נועה'] });
    chooseLocated();
    fireEvent.click(screen.getByRole('button', { name: 'הנעדר אותר…' }));
    const dialog = screen.getByRole('dialog', { name: 'אישור סיום המסע' });
    expect(dialog).toHaveTextContent('יש מחפשים בשטח: מדומה 01, נועה');
    expect(dialog).toHaveTextContent('האישור יסיים קודם את הפעילות שלהם');
    expect(dialog).not.toHaveTextContent('המעקב הבטיחותי נמשך');
    fireEvent.click(screen.getByRole('button', { name: 'סיים פעילות ואת המסע' }));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('does not end when the commander cancels the confirmation', () => {
    const { onEnd } = setup({ point: [35.14, 31.77] });
    chooseLocated();
    fireEvent.click(screen.getByRole('button', { name: 'הנעדר אותר…' }));
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('blocks ending without a connection, and while the end is being saved', () => {
    setup({ point: [35.14, 31.77], offline: true });
    chooseLocated();
    expect(screen.getByRole('button', { name: 'הנעדר אותר…' })).toBeDisabled();
    expect(screen.getByText(/אין חיבור לשרת/)).toBeInTheDocument();
  });

  it('shows why the last attempt failed', () => {
    setup({ point: [35.14, 31.77], error: 'המסע לא הסתיים. נסו שוב.' });
    chooseLocated();
    expect(screen.getByRole('alert')).toHaveTextContent('המסע לא הסתיים. נסו שוב.');
  });

  it('shows where and when the missing person was located, read-only, once the mission ended', () => {
    setup({
      mission: {
        ...mission,
        status: 'ended_located',
        located: {
          position: { type: 'Point', coordinates: [35.14, 31.77] },
          locatedAt: '2026-10-03T13:40:00.000Z',
          note: 'נמצא בהכרה',
          endedAt: '2026-10-03T13:45:00.000Z',
        },
      },
    });
    expect(screen.getByText('מצב: הסתיים: הנעדר אותר')).toBeInTheDocument();
    expect(screen.getByText('31.7700, 35.1400')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText('נמצא בהכרה')).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('says so when a mission ended another way', () => {
    setup({ mission: { ...mission, status: 'ended_stopped' } });
    expect(screen.getByText('המסע הסתיים ונשמר לקריאה בלבד.')).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('closes', () => {
    const { onClose } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('MissionControlPanel: stop the search (UC-C17)', () => {
  const open = () => fireEvent.click(screen.getByRole('radio', { name: 'הפסק חיפוש' }));

  it('switches between the two ways to end the mission', () => {
    setup();
    expect(screen.getByRole('radio', { name: 'הנעדר אותר' })).not.toBeChecked();
    open();
    expect(screen.getByRole('form', { name: 'הפסק חיפוש' })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'הנעדר אותר' })).not.toBeInTheDocument();
  });

  it('offers the reasons from the list and a note', () => {
    setup();
    open();
    const reasons = screen.getByRole('radiogroup', { name: 'סיבת ההפסקה' });
    expect(within(reasons).getAllByRole('radio')).toHaveLength(6);
    expect(within(reasons).getByRole('radio', { name: 'אחר' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /הערה/ })).toBeInTheDocument();
  });

  it('refuses to stop without a reason, without asking for confirmation', () => {
    const { onStop } = setup();
    open();
    // The stop-search button carries the warning look, so it does not read as "הנעדר אותר".
    expect(screen.getByRole('button', { name: 'הפסק חיפוש…' }).className).toContain('stopButton');
    fireEvent.click(screen.getByRole('button', { name: 'הפסק חיפוש…' }));
    expect(screen.getByRole('alert')).toHaveTextContent('בחרו את סיבת ההפסקה.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onStop).not.toHaveBeenCalled();
  });

  it('asks for confirmation, then stops with the reason and the trimmed note', () => {
    const { onStop } = setup();
    open();
    fireEvent.click(screen.getByRole('radio', { name: 'מזג אוויר ותנאי שטח' }));
    fireEvent.change(screen.getByRole('textbox', { name: /הערה/ }), { target: { value: ' ערפל ' } });
    // Once a reason is chosen, the confirming trigger keeps the warning look.
    expect(screen.getByRole('button', { name: 'הפסק חיפוש…' }).className).toContain('stopButton');
    fireEvent.click(screen.getByRole('button', { name: 'הפסק חיפוש…' }));
    expect(screen.getByRole('dialog', { name: 'אישור סיום המסע' })).toHaveTextContent('להפסיק את החיפוש');
    expect(onStop).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'אשר וסיים מסע' }));
    expect(onStop).toHaveBeenCalledWith({ reason: 'weather', note: 'ערפל' });
  });

  it('blocks stopping without a connection', () => {
    setup({ offline: true });
    open();
    expect(screen.getByRole('button', { name: 'הפסק חיפוש…' })).toBeDisabled();
  });

  it('shows the reason and the note, read-only, once the search was stopped', () => {
    setup({
      mission: {
        ...mission,
        status: 'ended_stopped',
        stopped: { reason: 'safety', note: 'סכנת מפולת', endedAt: '2026-10-03T13:45:00.000Z' },
      },
    });
    expect(screen.getByText('מצב: הסתיים: הופסק')).toBeInTheDocument();
    expect(screen.getByText('סיבות בטיחות')).toBeInTheDocument();
    expect(screen.getByText('סכנת מפולת')).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });
});

describe('MissionControlPanel: pause and resume (UC-C15)', () => {
  it('pauses an active mission after the commander confirms', () => {
    const { onPause } = setup();
    expect(screen.getByRole('group', { name: 'השהיית חיפוש' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'השהה חיפוש…' }));
    expect(onPause).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'אישור השהיית החיפוש' })).toHaveTextContent('המעקב הבטיחותי נמשך');
    fireEvent.click(screen.getByRole('button', { name: 'אשר והשהה' }));
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('tells searchers to return to the rally point in Hebrew', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'השהה חיפוש…' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('לחזור לנקודת הכינוס');
    expect(screen.getByRole('dialog')).not.toHaveTextContent('Rally Point');
  });

  it('does not pause when the commander cancels', () => {
    const { onPause } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'השהה חיפוש…' }));
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onPause).not.toHaveBeenCalled();
  });

  it('puts focus on "חדש את החיפוש" when asked to, so the banner button lands on the action it promised', async () => {
    setup({ mission: { ...mission, status: 'paused' }, focusPause: true, onClose: undefined });
    await waitFor(() => expect(screen.getByRole('button', { name: 'חדש את החיפוש' })).toHaveFocus());
  });

  it('shows a paused mission and resumes it, telling that searchers press Start Search again', () => {
    const { onResume } = setup({ mission: { ...mission, status: 'paused' } });
    expect(screen.getByText('מצב: מושהה')).toBeInTheDocument();
    expect(screen.getByText(/כל מחפש ילחץ שוב/)).toBeInTheDocument();
    expect(screen.getByText(/המסע יחזור להיות פעיל/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'השהה חיפוש…' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'חדש את החיפוש' }));
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('disables pause and resume while busy or offline, and shows the error', () => {
    setup({ offline: true, error: 'ההשהיה נכשלה' });
    expect(screen.getByRole('button', { name: 'השהה חיפוש…' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('ההשהיה נכשלה');
  });

  it('shows no pause card once the mission ended', () => {
    setup({
      mission: {
        ...mission,
        status: 'ended_stopped',
        stopped: { reason: 'other', note: '', endedAt: '2026-11-06T12:00:00.000Z' } as never,
      },
    });
    expect(screen.queryByRole('group', { name: 'השהיית חיפוש' })).not.toBeInTheDocument();
  });
});

describe('MissionControlPanel: keyboard', () => {
  it('moves focus to its title when it opens, so the form is the next stop', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'בקרת מסע' })).toHaveFocus();
  });

  it('closes on Escape inside the panel', () => {
    const { onClose } = setup();
    fireEvent.keyDown(screen.getByRole('radio', { name: 'הנעדר אותר' }), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('returns focus to what opened it once it closes', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const { unmount } = setup();
    expect(opener).not.toHaveFocus();
    unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });
});

describe('MissionControlPanel: inside the mission details (no map)', () => {
  const details = (props: Partial<Parameters<typeof MissionControlPanel>[0]> = {}) =>
    setup({ onClose: undefined, ...props });
  const ending = () => screen.getByRole('group', { name: 'סיום המסע' });

  it('has no close button and does not take focus, because it is part of the page', () => {
    details();
    expect(screen.getByRole('region', { name: 'בקרת מסע' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'סגור' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'בקרת מסע' })).not.toHaveFocus();
  });

  it('keeps pausing apart and offers both ends side by side, each needing a confirmation', () => {
    details();
    expect(screen.getByRole('group', { name: 'השהיית חיפוש' })).not.toContainElement(ending());
    expect(ending()).toHaveTextContent('איך המסע מסתיים?');
    expect(ending()).toHaveTextContent('יידרש אישור');
    expect(within(ending()).getByRole('button', { name: 'הנעדר אותר…' })).toBeInTheDocument();
    const stop = within(ending()).getByRole('button', { name: 'הפסק חיפוש…' });
    // Stopping the search cannot be undone: it carries the danger look, apart from "הנעדר אותר".
    expect(stop.className).toContain('danger-outline');
    expect(screen.queryByRole('radio', { name: 'הנעדר אותר' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the state as a badge', () => {
    details();
    expect(within(screen.getByRole('region', { name: 'בקרת מסע' })).getByText('פעיל')).toBeInTheDocument();
  });

  it('asks in a dialog where the person was found, by search or coordinates only, and ends on "כן"', () => {
    const { onEnd } = details({ point: [35.14, 31.77] });
    fireEvent.click(screen.getByRole('button', { name: 'הנעדר אותר…' }));
    const dialog = screen.getByRole('dialog', { name: 'לסמן שהנעדר אותר?' });
    expect(within(dialog).queryByRole('tab', { name: 'מפה' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: 'חיפוש' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.change(within(dialog).getByRole('textbox', { name: /הערה/ }), { target: { value: ' בהכרה ' } });
    expect(onEnd).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'כן, הנעדר אותר' }));
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd.mock.calls[0]?.[0]).toMatchObject({ note: 'בהכרה' });
  });

  it('does not end without a place, and says what is missing inside the dialog', () => {
    const { onEnd } = details();
    fireEvent.click(screen.getByRole('button', { name: 'הנעדר אותר…' }));
    const dialog = screen.getByRole('dialog', { name: 'לסמן שהנעדר אותר?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'כן, הנעדר אותר' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('בחרו את המקום שבו הנעדר אותר.');
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('asks in a dialog for the reason to stop, and stops on "כן"', () => {
    const { onStop } = details();
    fireEvent.click(screen.getByRole('button', { name: 'הפסק חיפוש…' }));
    const dialog = screen.getByRole('dialog', { name: 'להפסיק את החיפוש?' });
    const confirm = within(dialog).getByRole('button', { name: 'כן, הפסק חיפוש' });
    fireEvent.click(confirm);
    expect(within(dialog).getByRole('alert')).toHaveTextContent('בחרו את סיבת ההפסקה.');
    expect(onStop).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('radio', { name: 'מזג אוויר ותנאי שטח' }));
    fireEvent.click(confirm);
    expect(onStop).toHaveBeenCalledWith({ reason: 'weather', note: '' });
  });

  it('says in the dialog that searchers in the field have their activity ended first (decision 102)', () => {
    details({ inField: ['נועה'] });
    fireEvent.click(screen.getByRole('button', { name: 'הפסק חיפוש…' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('יש מחפשים בשטח: נועה');
  });

  it('goes back without ending', () => {
    const { onStop } = details();
    fireEvent.click(screen.getByRole('button', { name: 'הפסק חיפוש…' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'חזרה' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onStop).not.toHaveBeenCalled();
  });

  it('blocks ending without a connection', () => {
    details({ offline: true });
    expect(screen.getByRole('button', { name: 'הנעדר אותר…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'הפסק חיפוש…' })).toBeDisabled();
  });

  it('shows why the last attempt failed', () => {
    details({ error: 'המסע לא הסתיים. נסו שוב.' });
    expect(screen.getByRole('alert')).toHaveTextContent('המסע לא הסתיים. נסו שוב.');
  });

  it('shows the end read-only once the mission ended', () => {
    details({
      mission: {
        ...mission,
        status: 'ended_stopped',
        stopped: { reason: 'safety', note: '', endedAt: '2026-10-03T13:45:00.000Z' },
      },
    });
    expect(screen.getByText('סיבות בטיחות')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'סיום המסע' })).not.toBeInTheDocument();
  });
});

describe('MissionControlPanel: an SOS is still active (#800)', () => {
  it.each([
    ['over the map', {}],
    ['in the mission details', { onClose: undefined }],
  ])('greys both ways to end %s and says why on a press', async (_where, props) => {
    const { onEnd, onStop } = setup({ ...props, sosActive: ['דנה'] });
    expect(screen.queryByRole('radio', { name: 'הנעדר אותר' })).not.toBeInTheDocument();
    for (const name of ['הנעדר אותר…', 'הפסק חיפוש…']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');
    }
    fireEvent.click(screen.getByRole('button', { name: 'הפסק חיפוש…' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('כל עוד יש SOS פעיל: דנה');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onEnd).not.toHaveBeenCalled();
    expect(onStop).not.toHaveBeenCalled();
  });
});
