import type { MissionPolygon, OwnParticipation } from '@trace/schemas';
import { themes } from '@trace/design';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BackHandler } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MapSheet } from '.';
import { useMapFocus } from '../../MissionMap/mapFocus';
import { isolate } from '../../../i18n/rtl';
import type { MissionEnd } from '../../../mission/missionEnd';
import type * as Queries from '../../../mission/queries';
import { useOfflineState } from '../../../offline/state';
import type { FieldPermissions } from '../../../permissions/devicePermissions';
import { usePreferences } from '../../../state/preferences';
import { useSession } from '../../../state/session';
import { TestProviders } from '../../../test/providers';

const device = vi.hoisted(() => ({ read: vi.fn(), request: vi.fn() }));
vi.mock('../../../permissions/devicePermissions', () => ({
  readPermissions: device.read,
  requestPermission: device.request,
}));
const push = vi.hoisted(() => vi.fn());
vi.mock('expo-router', () => ({ useRouter: () => ({ push, replace: vi.fn() }), useIsFocused: () => true }));
const actions = vi.hoisted(() => ({
  start: { start: vi.fn(), starting: false, error: null as string | null },
  pause: { pause: vi.fn(), resume: vi.fn(), pending: false, error: null as string | null },
  finish: { finish: vi.fn(), pending: false, error: null as string | null },
}));
vi.mock('../../../mission/useStartSearch', () => ({ useStartSearch: () => actions.start }));
vi.mock('../../../mission/useSearchPause', () => ({ useSearchPause: () => actions.pause }));
vi.mock('../../../mission/useSearchFinish', () => ({ useSearchFinish: () => actions.finish }));
vi.mock('../../../mission/useFinishActivity', () => ({
  useFinishActivity: () => ({ finish: vi.fn(), pending: false, error: null }),
}));
vi.mock('../../../mission/queries', async (importOriginal) => ({
  ...(await importOriginal<typeof Queries>()),
  useMission: () => ({ data: { rallyPoint: { type: 'Point', coordinates: [35.2, 31.8] } } }),
}));
vi.mock('../../../location/useCurrentFix', () => ({
  useCurrentFix: () => ({ state: 'ready', fix: { position: [35.13, 31.78], accuracy: 5, at: 0 } }),
}));

const MISSION = '00000000-0000-4000-8000-000000000001';
const polygon = (id: string, name: string, activeSearchers: number): MissionPolygon => ({
  id,
  missionId: MISSION,
  name,
  status: 'active',
  coverage: null,
  activeSearchers,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [35, 31.7],
        [35.01, 31.7],
        [35.01, 31.71],
        [35, 31.7],
      ],
    ],
  },
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
});
const north = polygon('00000000-0000-4000-8000-0000000000a1', 'ואדי צפוני', 7);
const south = polygon('00000000-0000-4000-8000-0000000000b2', 'מדרון דרומי', 1);
const participation: OwnParticipation = {
  id: '00000000-0000-4000-8000-000000000002',
  callsign: 4,
  status: 'assigned',
  polygonId: north.id,
  taskStatus: 'ready',
};
const granted = (override: Partial<FieldPermissions> = {}): FieldPermissions => ({
  location: 'granted',
  backgroundLocation: 'granted',
  push: 'granted',
  camera: 'ask',
  ...override,
});

type Task = OwnParticipation['taskStatus'];
interface Show {
  paused?: boolean;
  end?: MissionEnd;
  side?: boolean;
  polygonId?: string;
}
const sheet = (taskStatus: Task, { paused = false, end = null, side, polygonId = north.id }: Show = {}) => (
  <MapSheet
    assigned={{ ...participation, taskStatus, polygonId }}
    polygons={[north, south]}
    missionPaused={paused}
    missionEnd={end}
    side={side}
  />
);
const show = (taskStatus: Task, options?: Show) => render(sheet(taskStatus, options), { wrapper: TestProviders });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const noButton = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();

beforeEach(() => {
  vi.clearAllMocks();
  device.read.mockResolvedValue(granted());
  Object.assign(actions.start, { starting: false, error: null });
  Object.assign(actions.pause, { pending: false, error: null });
  Object.assign(actions.finish, { pending: false, error: null });
  useSession.setState({ ...useSession.getInitialState(), token: 'tok', missionId: MISSION, participation });
  useOfflineState.setState({
    missionId: MISSION,
    saved: ['mission', 'photo', 'polygons', 'map'],
    loaded: true,
    running: false,
    failed: false,
  });
});
afterEach(() => usePreferences.setState(usePreferences.getInitialState()));

describe('before the search', () => {
  it('says where, how many search there, and starts with one tap', async () => {
    show('ready');
    expect(await screen.findByRole('heading', { name: 'מוכן להתחיל' })).toBeInTheDocument();
    expect(screen.getByText(`${isolate('ואדי צפוני')}, 7 מחפשים בפוליגון`)).toBeInTheDocument();
    expect(screen.getByText('04')).toBeInTheDocument();
    expect(screen.getByText(/מעקב המיקום והמסלול מתחילים/)).toBeInTheDocument();
    // The web button takes presses only after the effects of the render that enabled it.
    await act(async () => {});
    fireEvent.click(button('התחל חיפוש'));
    expect(actions.start.start).toHaveBeenCalled();
  });

  it('blocks the start and names what is missing, with how to grant it (UC-F06)', async () => {
    device.read.mockResolvedValue(granted({ backgroundLocation: 'ask', push: 'ask' }));
    useOfflineState.setState({ saved: ['mission'] });
    show('ready');
    expect(await screen.findByText(/חסר: מיקום ברקע, התראות, השלמת ההורדה/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'שובצת לפוליגון' })).toBeInTheDocument();
    expect(button('התחל חיפוש')).toBeDisabled();
    const [first] = within(screen.getByTestId('map-sheet-scroll')).getAllByRole('button');
    expect(first).toHaveAccessibleName('אשר הרשאה');
    fireEvent.click(button('אשר הרשאה'));
    await waitFor(() => expect(device.request).toHaveBeenCalledWith('backgroundLocation'));
  });

  it('claims nothing about permissions until the phone answers', () => {
    device.read.mockReturnValue(new Promise(() => {}));
    show('ready');
    expect(button('התחל חיפוש')).toBeDisabled();
    expect(screen.queryByText(/חסר:/)).not.toBeInTheDocument();
  });

  it('closes the button while the start is on its way, and says why it failed', async () => {
    Object.assign(actions.start, { starting: true, error: 'אין חיבור לשרת. החיפוש לא התחיל, נסו שוב.' });
    show('ready');
    expect(await screen.findByText(/מעקב המיקום והמסלול מתחילים/)).toBeInTheDocument();
    expect(button('התחל חיפוש')).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('אין חיבור לשרת');
  });
});

describe('during the search', () => {
  it('opens a sighting and a field report with one tap each (#1144)', () => {
    show('searching');
    fireEvent.click(button('תצפית בנעדר'));
    expect(push).toHaveBeenLastCalledWith('/sighting', expect.anything());
    fireEvent.click(button('דיווח שטח'));
    expect(push).toHaveBeenLastCalledWith('/report', expect.anything());
  });

  it('pauses with one tap, and not twice while it is on its way', () => {
    const { rerender } = show('searching');
    fireEvent.click(button('השהה'));
    expect(actions.pause.pause).toHaveBeenCalledTimes(1);
    actions.pause.pending = true;
    rerender(sheet('searching'));
    expect(button('השהה')).toBeDisabled();
  });

  it('goes on from a pause, and says tracking is off meanwhile', () => {
    actions.pause.error = 'אין חיבור לשרת.';
    show('paused');
    expect(screen.getByText(/מעקב המיקום כבוי/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('אין חיבור לשרת.');
    fireEvent.click(button('המשך חיפוש'));
    expect(actions.pause.resume).toHaveBeenCalled();
    expect(button('תצפית בנעדר')).toBeInTheDocument();
  });

  it.each([
    ['ready', 'התחל חיפוש'],
    ['searching', 'תצפית בנעדר'],
    ['paused', 'המשך חיפוש'],
  ] as const)('puts the main action first while %s, and what does not fit can be scrolled to', (task, action) => {
    show(task);
    const [first] = within(screen.getByTestId('map-sheet-scroll')).getAllByRole('button');
    expect(first).toHaveAccessibleName(action);
  });
});

describe('"סיימתי חיפוש…" (UC-F08)', () => {
  it('asks in place of the whole sheet, says what it means, and finishes', () => {
    show('searching');
    fireEvent.click(button('סיימתי חיפוש…'));
    expect(actions.finish.finish).not.toHaveBeenCalled();
    expect(screen.getByText(/תישאר משובץ לפוליגון עד החלטת המנהל.*הפוליגון לא יסומן כהושלם/)).toBeInTheDocument();
    noButton('השהה');
    fireEvent.click(button('כן, סיימתי חיפוש'));
    expect(actions.finish.finish).toHaveBeenCalledTimes(1);
  });

  it('goes back without finishing', () => {
    show('paused');
    fireEvent.click(button('סיימתי חיפוש…'));
    fireEvent.click(button('חזרה לחיפוש'));
    expect(button('המשך חיפוש')).toBeInTheDocument();
    expect(actions.finish.finish).not.toHaveBeenCalled();
  });

  it('takes Android\'s "back" as a no', () => {
    const add = vi.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: () => {} });
    show('searching');
    fireEvent.click(button('סיימתי חיפוש…'));
    const back = add.mock.calls.at(-1)?.[1];
    act(() => {
      back?.({ type: 'hardwareBackPress', timeStamp: 0 });
    });
    expect(button('תצפית בנעדר')).toBeInTheDocument();
    expect(actions.finish.finish).not.toHaveBeenCalled();
    add.mockRestore();
  });

  it('blocks a second tap while it is on its way and shows why it failed', () => {
    Object.assign(actions.finish, { pending: true, error: 'המסע מושהה.' });
    show('searching');
    fireEvent.click(button('סיימתי חיפוש…'));
    expect(button('כן, סיימתי חיפוש')).toBeDisabled();
    expect(screen.getByText('המסע מושהה.')).toBeInTheDocument();
  });

  it('closes when the search stopped meanwhile, and does not come back with the next one', () => {
    const { rerender } = show('searching');
    fireEvent.click(button('סיימתי חיפוש…'));
    rerender(sheet('finished'));
    expect(screen.getByRole('heading', { name: 'החיפוש הסתיים' })).toBeInTheDocument();
    rerender(sheet('searching'));
    expect(screen.getByRole('heading', { name: 'בחיפוש' })).toBeInTheDocument();
  });
});

describe('when the search is over or stopped', () => {
  it('leaves a finished searcher assigned, with only the end of the activity to press', () => {
    show('finished');
    expect(screen.getByText(/השיבוץ נשאר, והמנהל יחליט מה הלאה/)).toBeInTheDocument();
    expect(button('סיימתי פעילות…')).toBeInTheDocument();
    noButton('התחל חיפוש');
    noButton('תצפית בנעדר');
  });

  it.each(['ready', 'searching', 'paused'] as const)(
    'sends a %s searcher to the rally point while the commander paused the mission, still able to report (UC-C15)',
    (task) => {
      show(task, { paused: true });
      expect(screen.getByRole('heading', { name: 'המסע מושהה' })).toBeInTheDocument();
      expect(screen.getByText(/חזור לנקודת הכינוס והמתן.*לוחצים שוב על "התחל חיפוש"/)).toBeInTheDocument();
      expect(button('דיווח שטח')).toBeInTheDocument();
      noButton(/התחל חיפוש|המשך חיפוש|השהה|סיימתי חיפוש/);
    },
  );

  it('says the pause also to a searcher who finished, and sends them back (UC-C15)', () => {
    show('finished', { paused: true });
    expect(screen.getByRole('heading', { name: 'המסע מושהה' })).toBeInTheDocument();
    expect(screen.getByText(/החיפוש שלך הסתיים\. חזור לנקודת הכינוס/)).toBeInTheDocument();
    expect(button('סיימתי פעילות…')).toBeInTheDocument();
    noButton('דיווח שטח');
  });

  it('shows the Rally Point on the map', () => {
    show('ready', { paused: true });
    fireEvent.click(button('הצג את נקודת הכינוס'));
    expect(useMapFocus.getState().target?.point).toEqual([35.2, 31.8]);
  });

  it.each([
    [{ kind: 'located' }, 'הנעדר אותר', /המסע הסתיים\. הפסק לחפש/],
    [{ kind: 'stopped', reason: 'מזג אוויר' }, 'החיפוש הופסק', /מזג אוויר.*הפסק לחפש/],
    [{ kind: 'stopped', reason: null }, 'החיפוש הופסק', /^הפסק לחפש/],
  ] as const)('says how the commander ended the mission, also over a pause: %o', (end, title, text) => {
    show('searching', { end, paused: true });
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(button('סיימתי פעילות…')).toBeInTheDocument();
    noButton('תצפית בנעדר');
    noButton('הקטן את החלונית');
  });
});

describe('the notice of an assignment (UC-F05)', () => {
  const notify = (kind: 'assigned' | 'moved' | 'resumed', polygonId = south.id) =>
    useSession.setState({ assignmentNotice: { kind, polygonId } });

  it('says the searcher was moved, until they dismiss it', () => {
    notify('moved');
    show('ready', { polygonId: south.id });
    expect(screen.getByRole('alert')).toHaveTextContent(
      `השיבוץ שונה לפוליגון ${isolate('מדרון דרומי')}. המשימה הקודמת נשמרה.`,
    );
    expect(screen.getByText(`${isolate('מדרון דרומי')}, מחפש אחד בפוליגון`)).toBeInTheDocument();
    fireEvent.click(button('הבנתי'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says the mission was resumed and Start Search must be pressed again (UC-C15)', () => {
    notify('resumed');
    show('ready');
    expect(screen.getByRole('alert')).toHaveTextContent("המסע חודש. יש ללחוץ שוב על 'התחל חיפוש' כדי לחזור לחפש.");
  });

  it('names no polygon while the polygons load', () => {
    notify('moved', 'unknown');
    show('ready', { polygonId: 'unknown' });
    expect(screen.getByRole('alert')).toHaveTextContent('השיבוץ שונה לפוליגון. המשימה הקודמת נשמרה.');
    expect(screen.getByText('הפוליגון שלך נטען…')).toBeInTheDocument();
  });
});

describe('the sheet when shrunk', () => {
  it.each([
    ['ready', 'התחל חיפוש'],
    ['searching', 'תצפית בנעדר'],
    ['paused', 'המשך חיפוש'],
  ] as const)('keeps the state and the main action while %s', (task, action) => {
    show(task);
    fireEvent.click(button('הקטן את החלונית'));
    expect(screen.getByRole('heading')).toBeInTheDocument();
    expect(button(action)).toBeInTheDocument();
    noButton('סיימתי חיפוש…');
    fireEvent.click(button('הרחב את החלונית'));
    expect(button('הקטן את החלונית')).toBeInTheDocument();
  });

  it('closes the notice, and opens again for a new one', () => {
    useSession.setState({ assignmentNotice: { kind: 'assigned', polygonId: north.id } });
    show('searching');
    fireEvent.click(button('הקטן את החלונית'));
    expect(useSession.getState().assignmentNotice).toBeNull();
    act(() => useSession.setState({ assignmentNotice: { kind: 'moved', polygonId: north.id } }));
    expect(button('הקטן את החלונית')).toBeInTheDocument();
  });

  it('has no handle beside the map', () => {
    show('searching', { side: true });
    noButton('הקטן את החלונית');
    expect(button('תצפית בנעדר')).toBeInTheDocument();
  });
});

it.each(['night', 'day'] as const)('works in %s', (id) => {
  usePreferences.setState({ themePreference: id });
  show('searching');
  expect(screen.getByTestId('map-sheet')).toHaveStyle({ backgroundColor: themes[id].color.surface });
});
