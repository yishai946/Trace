import type { MissionPolygon } from '@trace/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MapNotice } from '.';
import { useConnectivity } from '../../../connectivity';
import { useLiveFix } from '../../../location/useLiveFix';
import { NOT_UP_TO_DATE } from '../../../mission/mapWarning';
import { useSession } from '../../../state/session';
import { TestProviders } from '../../../test/providers';
import { useMapFocus } from '../../MissionMap/mapFocus';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('expo-router', () => ({ useRouter: () => router }));
vi.mock('../../../location/useLiveFix', () => ({ useLiveFix: vi.fn() }));

const polygon: MissionPolygon = {
  id: '00000000-0000-4000-8000-0000000000a1',
  missionId: '00000000-0000-4000-8000-000000000001',
  name: 'ואדי צפוני',
  status: 'active',
  coverage: null,
  activeSearchers: 1,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [35.1, 31.7],
        [35.11, 31.7],
        [35.11, 31.71],
        [35.1, 31.71],
        [35.1, 31.7],
      ],
    ],
  },
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
};
const loaded = { isError: false, isFetching: false, data: [polygon], refetch: vi.fn(), notUpToDate: false };
interface Show {
  polygons?: Partial<React.ComponentProps<typeof MapNotice>['polygons']>;
  locatedWaiting?: boolean;
}
const notice = ({ polygons, locatedWaiting = false }: Show = {}) => (
  <MapNotice polygons={{ ...loaded, ...polygons }} locatedWaiting={locatedWaiting} />
);
const show = (options?: Show) => render(notice(options), { wrapper: TestProviders });
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLiveFix).mockReturnValue(null);
  useConnectivity.setState({ online: null });
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't',
    missionId: polygon.missionId,
    participation: { id: 'p', callsign: 7, status: 'assigned', polygonId: polygon.id, taskStatus: 'searching' },
  });
});

describe('MapNotice', () => {
  it('leaves the map clear when nothing is wrong, also offline, which the status line says', () => {
    useConnectivity.setState({ online: false });
    show();
    expect(screen.queryByTestId('map-notice')).not.toBeInTheDocument();
  });

  it('says how far and which way the polygon is, and shows it on the map (UC-S04)', () => {
    vi.mocked(useLiveFix).mockReturnValue({ position: [35.0995, 31.705], accuracy: 5, at: 1 });
    useSession.setState({ outsidePolygon: true });
    show();
    expect(screen.getByText('יצאת מגבול הפוליגון')).toBeInTheDocument();
    expect(screen.getByText(/הגבול .* מזרחה\. חזור אליו או פנה למנהל/)).toBeInTheDocument();
    fireEvent.click(button('הצג על המפה את הנקודה הקרובה בגבול הפוליגון'));
    expect(useMapFocus.getState().target?.point[0]).toBeCloseTo(35.1, 3);
  });

  it('still warns of leaving the polygon without a position, and it cannot be closed', () => {
    useSession.setState({ outsidePolygon: true });
    show();
    expect(screen.getByText('חזור לתוך האזור או פנה למנהל.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows one warning at a time, the gravest first, and the next once it is closed', () => {
    useSession.setState({ tracking: true, batteryLevel: 5 });
    const { rerender } = show({ locatedWaiting: true, polygons: { notUpToDate: true } });
    expect(screen.getAllByTestId('map-notice')).toHaveLength(1);
    // It stays until the commander has it: they do not know yet that the person was found (UC-F09).
    expect(screen.getByText('"הנעדר אותר" עוד לא הגיע למנהל')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'הבנתי' })).not.toBeInTheDocument();
    rerender(notice({ polygons: { notUpToDate: true } }));
    expect(screen.getByText('הסוללה נמוכה')).toBeInTheDocument();
    fireEvent.click(button('הבנתי'));
    expect(screen.getByText(NOT_UP_TO_DATE)).toBeInTheDocument();
    fireEvent.click(button('הבנתי'));
    expect(screen.queryByTestId('map-notice')).not.toBeInTheDocument();
  });

  it('warns again when what was closed ended and came back', () => {
    const saved = { polygons: { notUpToDate: true } };
    const { rerender } = show(saved);
    fireEvent.click(button('הבנתי'));
    rerender(notice());
    rerender(notice(saved));
    expect(screen.getByText(NOT_UP_TO_DATE)).toBeInTheDocument();
  });

  it('says what to do about a lost GPS (decision 42)', () => {
    useSession.setState({ gpsAvailable: false });
    show();
    expect(screen.getByText('הפעל את שירותי המיקום בטלפון.')).toBeInTheDocument();
  });

  it('says nothing of the battery once tracking ended', () => {
    useSession.setState({ tracking: false, batteryLevel: 5 });
    show();
    expect(screen.queryByTestId('map-notice')).not.toBeInTheDocument();
  });

  it('puts what stops the map from showing before every warning, with a retry', () => {
    useSession.setState({ outsidePolygon: true });
    show({ polygons: { isError: true, data: undefined } });
    expect(screen.queryByText('יצאת מגבול הפוליגון')).not.toBeInTheDocument();
    fireEvent.click(button('נסה שוב'));
    expect(loaded.refetch).toHaveBeenCalled();
  });

  it('sends a searcher without a mission to join one', () => {
    useSession.setState({ missionId: null });
    show();
    fireEvent.click(button('הצטרף למסע'));
    expect(router.push).toHaveBeenCalledWith('/join', expect.anything());
  });
});
