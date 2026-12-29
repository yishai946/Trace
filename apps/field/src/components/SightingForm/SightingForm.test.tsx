import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { themes } from '@trace/design';
import type { Mission, MissionPolygon } from '@trace/schemas';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SightingForm } from '.';
import { usePreferences } from '../../state/preferences';
import { TestProviders } from '../../test/providers';

const fix = vi.hoisted(() => ({
  current: { state: 'ready', fix: { position: [35.13, 31.78], accuracy: 5, at: 1 } } as object,
}));
vi.mock('../../location/useCurrentFix', () => ({ useCurrentFix: () => fix.current }));
const submit = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('../../sightings/submit', () => ({ submitSighting: submit.fn }));
vi.mock('../MissionMap', () => ({
  MissionMap: ({
    onPressMap,
    marker,
    accessibilityLabel,
  }: {
    onPressMap?: (position: [number, number]) => void;
    marker?: { label: string } | null;
    accessibilityLabel?: string;
  }) => (
    <div role="img" aria-label={accessibilityLabel}>
      <button onClick={() => onPressMap?.([35.0139, 31.7412])}>סמן במפה</button>
      {marker ? <span>{marker.label}</span> : null}
    </div>
  ),
}));

vi.mock('../SosButton', () => ({ SosButton: () => <button type="button">SOS</button> }));
const missionId = '00000000-0000-4000-8000-000000000001';
const mission: Mission = {
  id: missionId,
  name: 'מסע 0412',
  status: 'active',
  joinCode: 'K7-4Q2',
  commander: { name: 'ישי', phoneNumber: null },
  missingPerson: {
    name: 'נועם אברהם',
    age: 74,
    disappearedAt: '2026-10-03T11:20:00+03:00',
    description: 'מעיל חום',
    additionalInfo: null,
    profile: EMPTY_MISSION_PROFILE,
    photoUrl: null,
  },
  rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
  lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
  located: null,
  stopped: null,
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
};
const polygon: MissionPolygon = {
  id: '00000000-0000-4000-8000-0000000000a1',
  missionId,
  name: 'A',
  status: 'active',
  coverage: null,
  activeSearchers: 1,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [35.0, 31.7],
        [35.02, 31.7],
        [35.02, 31.76],
        [35.0, 31.76],
        [35.0, 31.7],
      ],
    ],
  },
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
};

const onCancel = vi.fn();
const onDone = vi.fn();
const renderForm = (polygons: MissionPolygon[] = [], assignedPolygonId: string | null = null) =>
  render(
    <SightingForm
      missionId={missionId}
      mission={mission}
      polygons={polygons}
      assignedPolygonId={assignedPolygonId}
      onCancel={onCancel}
      onDone={onDone}
    />,
    { wrapper: TestProviders },
  );
/** The time is "now" until the searcher asks to change it. */
const openTime = () => fireEvent.click(screen.getByRole('button', { name: 'שינוי שעה' }));
const stripBidi = (text: string | null) => (text ?? '').replace(/[\u2066-\u2069]/g, '');
/** Presses the send button and returns it. */
const send = () => {
  const button = screen.getByRole('button', { name: 'שלח תצפית למנהל' });
  fireEvent.click(button);
  return button;
};
/**
 * The button that leads back to the map once the sighting left the form. It must be a new button, not the send button
 * relabelled: react-native-web applies a reused button's new press handler only after the screen is painted, so a
 * fast press could still find it disabled (#205).
 */
const backToMap = (sendButton: HTMLElement) => {
  const back = screen.getByRole('button', { name: 'חזרה למפה' });
  expect(back).not.toBe(sendButton);
  return back;
};

beforeEach(() => {
  fix.current = { state: 'ready', fix: { position: [35.13, 31.78], accuracy: 5, at: 1 } };
  submit.fn.mockReset().mockResolvedValue('sent');
  onCancel.mockReset();
  onDone.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  usePreferences.setState(usePreferences.getInitialState());
});

describe('SightingForm', () => {
  it('shows the Fm09 fields with their defaults', () => {
    renderForm();
    expect(screen.getByRole('heading', { name: 'תצפית בנעדר' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'אני ראיתי' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'איפה שאני' })).toBeChecked();
    expect(screen.getByRole('img', { name: 'מפת מיקום התצפית' })).toBeInTheDocument();
    expect(screen.getByText('עכשיו')).toBeInTheDocument();
    expect(screen.getByText('נועם אברהם, 74, מעיל חום')).toBeInTheDocument();
    expect(screen.getByLabelText('מה ראית?')).toHaveValue('');
  });

  it('sends the place, time, description and source', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 17, 0, 0));
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'עד ראייה' }));
    openTime();
    fireEvent.change(screen.getByLabelText('זמן התצפית'), { target: { value: '16:58' } });
    fireEvent.change(screen.getByLabelText('מה ראית?'), { target: { value: 'אדם עם כובע אפור' } });
    const sendButton = send();
    expect(await screen.findByText('התצפית נשלחה למנהל ומופיעה במפה.')).toBeInTheDocument();
    // Sent and read-only: nothing left to edit, what was sent is shown.
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('עד ראייה')).toBeInTheDocument();
    expect(screen.getByText('16:58')).toBeInTheDocument();
    expect(screen.getByText('אדם עם כובע אפור')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(backToMap(sendButton));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(submit.fn).toHaveBeenCalledWith({
      missionId,
      sighting: {
        id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/),
        position: { type: 'Point', coordinates: [35.13, 31.78] },
        observedAt: new Date(2026, 9, 3, 16, 58).toISOString(),
        source: 'witness',
        description: 'אדם עם כובע אפור',
      },
    });
  });

  it('takes a point picked on the map, switches to it and sends it', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'סמן במפה' }));
    expect(screen.getByRole('radio', { name: 'בחירה במפה' })).toBeChecked();
    expect(stripBidi(screen.getByText(/31\.7412/).textContent)).toContain('31.7412, 35.0139');
    expect(screen.getByText('תצפית')).toBeInTheDocument();
    send();
    await waitFor(() => expect(submit.fn).toHaveBeenCalled());
    expect(submit.fn.mock.calls[0]![0].sighting.position.coordinates).toEqual([35.0139, 31.7412]);
  });

  it('names the polygon the place is in', () => {
    renderForm([polygon]);
    fireEvent.click(screen.getByRole('button', { name: 'סמן במפה' }));
    expect(stripBidi(screen.getByText(/31\.7412/).textContent)).toBe('31.7412, 35.0139, פוליגון A');
  });

  it('marks a point outside the searcher’s polygon', () => {
    renderForm([polygon], polygon.id);
    const line = () => stripBidi(screen.getByText(/\d+\.\d{4}, /).textContent);
    expect(line()).toBe('31.7800, 35.1300, מחוץ לפוליגון שלך');
    fireEvent.click(screen.getByRole('button', { name: 'סמן במפה' }));
    expect(line()).toBe('31.7412, 35.0139, פוליגון A');
  });

  it('names another polygon the point is in, and says it is outside the own one', () => {
    const other = { ...polygon, id: '00000000-0000-4000-8000-0000000000b1', name: 'B' };
    const own = {
      ...polygon,
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [36.0, 31.7],
            [36.02, 31.7],
            [36.02, 31.76],
            [36.0, 31.7],
          ] as [number, number][],
        ],
      },
    };
    renderForm([own, other], own.id);
    fireEvent.click(screen.getByRole('button', { name: 'סמן במפה' }));
    expect(stripBidi(screen.getByText(/31\.7412/).textContent)).toBe('31.7412, 35.0139, פוליגון B, מחוץ לפוליגון שלך');
  });

  it('says it is locating, and when the location is unavailable', () => {
    fix.current = { state: 'locating', fix: null };
    const { unmount } = renderForm();
    expect(screen.getByText('מאתר את המיקום שלך…')).toBeInTheDocument();
    unmount();
    fix.current = { state: 'unavailable', fix: null };
    renderForm();
    expect(screen.getByText('המיקום שלך לא זמין. יש לבחור את המקום במפה.')).toBeInTheDocument();
  });

  it('asks to tap the map while no point is picked', () => {
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'בחירה במפה' }));
    expect(screen.getByText('יש להקיש על המפה במקום שבו נראה הנעדר.')).toBeInTheDocument();
  });

  it('keeps the picked point when going back to my location and again', () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'סמן במפה' }));
    fireEvent.click(screen.getByRole('radio', { name: 'איפה שאני' }));
    expect(stripBidi(screen.getByText(/31\.78/).textContent)).toContain('31.7800, 35.1300');
    fireEvent.click(screen.getByRole('radio', { name: 'בחירה במפה' }));
    expect(stripBidi(screen.getByText(/31\.7412/).textContent)).toContain('31.7412, 35.0139');
  });

  it('does not send without a position', () => {
    fix.current = { state: 'unavailable', fix: null };
    renderForm();
    send();
    expect(screen.getByRole('alert')).toHaveTextContent('יש לבחור את מקום התצפית במפה, או להמתין למיקום.');
    expect(submit.fn).not.toHaveBeenCalled();
  });

  it('refuses a time that is not a time of day', () => {
    renderForm();
    openTime();
    fireEvent.change(screen.getByLabelText('זמן התצפית'), { target: { value: '25:00' } });
    send();
    expect(screen.getByRole('alert')).toHaveTextContent('יש להזין שעה כמו 16:58.');
    expect(screen.getByLabelText('זמן התצפית')).toHaveAttribute('aria-invalid', 'true');
    expect(submit.fn).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('זמן התצפית'), { target: { value: '16:5' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('puts the time of now with the "עכשיו" button', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 17, 42, 0));
    renderForm();
    openTime();
    fireEvent.change(screen.getByLabelText('זמן התצפית'), { target: { value: '10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'עכשיו' }));
    expect(screen.getByLabelText('זמן התצפית')).toHaveValue('17:42');
  });

  it('keeps the sighting on the phone when there is no connection, and goes back to the map', async () => {
    submit.fn.mockResolvedValue('pending');
    renderForm();
    const sendButton = send();
    expect(
      await screen.findByText('אין חיבור. התצפית נשמרה בטלפון ותישלח אוטומטית כשהחיבור יחזור.'),
    ).toBeInTheDocument();
    fireEvent.click(backToMap(sendButton));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('says the sighting waits for a retry when the server could not take it, not that there is no connection', async () => {
    submit.fn.mockResolvedValue('retrying');
    renderForm();
    send();
    expect(
      await screen.findByText('השרת לא קיבל את התצפית. היא נשמרה בטלפון ותישלח שוב אוטומטית.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/אין חיבור/)).not.toBeInTheDocument();
  });

  it('says the sighting itself was refused, not that the mission ended', async () => {
    submit.fn.mockResolvedValue('invalid');
    renderForm();
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent('התצפית לא נשלחה: השרת דחה אותה. אפשר לנסות לדווח שוב.');
  });

  it('says when the server refused the sighting for good', async () => {
    submit.fn.mockResolvedValue('rejected');
    renderForm();
    const sendButton = send();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'התצפית לא נשלחה: המסע הסתיים או שהפעילות שלך בו הסתיימה.',
    );
    fireEvent.click(backToMap(sendButton));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('says when the sighting could not be saved on the phone, and lets the searcher try again', async () => {
    submit.fn.mockRejectedValue(new Error('disk full'));
    renderForm();
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent('לא ניתן לשמור את התצפית בטלפון. אפשר לנסות שוב.');
    expect(screen.getByRole('button', { name: 'שלח תצפית למנהל' })).toBeEnabled();
  });

  it('does not send twice while sending', async () => {
    let finish: (value: string) => void = () => {};
    submit.fn.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderForm();
    send();
    const sending = await screen.findByRole('button', { name: 'שולח…' });
    expect(sending).toBeDisabled();
    expect(screen.getByRole('button', { name: 'ביטול' })).toBeDisabled();
    fireEvent.click(sending);
    expect(submit.fn).toHaveBeenCalledTimes(1);
    await act(async () => finish('sent'));
  });

  it('sends one sighting when send is pressed twice before the screen repaints', async () => {
    renderForm();
    const button = screen.getByRole('button', { name: 'שלח תצפית למנהל' });
    act(() => {
      button.click();
      button.click();
    });
    await screen.findByText('התצפית נשלחה למנהל ומופיעה במפה.');
    expect(submit.fn).toHaveBeenCalledTimes(1);
  });

  it('takes "now" as the time of sending, not the time the form opened', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 17, 0, 0));
    renderForm();
    vi.setSystemTime(new Date(2026, 9, 3, 17, 12, 0));
    send();
    expect(await screen.findByText('17:12')).toBeInTheDocument();
    expect(submit.fn.mock.calls[0]![0].sighting.observedAt).toBe(new Date(2026, 9, 3, 17, 12).toISOString());
  });

  it('sends the time the open field shows, however long it was left open', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 17, 0, 0));
    renderForm();
    openTime();
    vi.setSystemTime(new Date(2026, 9, 3, 17, 20, 0));
    expect(screen.getByLabelText('זמן התצפית')).toHaveValue('17:00');
    send();
    await waitFor(() => expect(submit.fn).toHaveBeenCalled());
    expect(submit.fn.mock.calls[0]![0].sighting.observedAt).toBe(new Date(2026, 9, 3, 17, 0).toISOString());
  });

  it('keeps a typed time, however long the form stays open', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 17, 0, 0));
    renderForm();
    openTime();
    fireEvent.change(screen.getByLabelText('זמן התצפית'), { target: { value: '16:00' } });
    vi.setSystemTime(new Date(2026, 9, 3, 17, 30, 0));
    send();
    await waitFor(() => expect(submit.fn).toHaveBeenCalled());
    expect(submit.fn.mock.calls[0]![0].sighting.observedAt).toBe(new Date(2026, 9, 3, 16, 0).toISOString());
  });

  it.each([
    ['a witness source', () => fireEvent.click(screen.getByRole('radio', { name: 'עד ראייה' }))],
    ['a point picked on the map', () => fireEvent.click(screen.getByRole('button', { name: 'סמן במפה' }))],
    [
      'a typed time',
      () => {
        openTime();
        fireEvent.change(screen.getByLabelText('זמן התצפית'), { target: { value: '10:00' } });
      },
    ],
  ])('asks before throwing away %s', (_what, enter) => {
    renderForm();
    enter();
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(screen.getByText('לבטל ולמחוק את מה שנכתב?')).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('does not count only looking at the time, or going back to "עכשיו"', () => {
    renderForm();
    openTime();
    fireEvent.change(screen.getByLabelText('זמן התצפית'), { target: { value: '10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'עכשיו' }));
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('closes without sending', () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(submit.fn).not.toHaveBeenCalled();
  });

  it.each(['night', 'day'] as const)('raises the checked choices and marks errors in the %s theme', (id) => {
    usePreferences.setState({ themePreference: id });
    fix.current = { state: 'unavailable', fix: null };
    renderForm();
    expect(screen.getByRole('radio', { name: 'אני ראיתי' })).toHaveStyle({
      backgroundColor: themes[id].color.surfaceRaised,
    });
    send();
    expect(screen.getByRole('alert')).toHaveStyle({ borderColor: themes[id].color.warning });
  });
});
