import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MapSheet } from '.';
import { useSession } from '../../../state/session';
import { TestProviders } from '../../../test/providers';

vi.mock('../../../permissions/devicePermissions', () => ({
  readPermissions: async () => ({ location: 'granted', backgroundLocation: 'granted', push: 'granted', camera: 'ask' }),
  requestPermission: async () => {},
}));
const push = vi.hoisted(() => vi.fn());
vi.mock('expo-router', () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock('../../../mission/useFinishActivity', () => ({
  useFinishActivity: () => ({ finish: vi.fn(), pending: false, error: null }),
}));
vi.mock('../../../location/useCurrentFix', () => ({
  useCurrentFix: () => ({ state: 'ready', fix: { position: [35.13, 31.78], accuracy: 5, at: 0 } }),
}));

const participation = {
  id: '00000000-0000-4000-8000-000000000002',
  callsign: 7,
  status: 'assigned',
  polygonId: '00000000-0000-4000-8000-0000000000a1',
  taskStatus: 'searching',
} as const;

const show = (missionEnded: boolean) =>
  render(
    <MapSheet assigned={participation} polygons={[]} hasMission missionPaused={false} missionEnded={missionEnded} />,
    {
      wrapper: TestProviders,
    },
  );

describe('MapSheet when the mission ended', () => {
  beforeEach(() =>
    useSession.setState({
      ...useSession.getInitialState(),
      token: 'tok',
      missionId: '00000000-0000-4000-8000-000000000001',
      participation,
    }),
  );

  it('offers "סיימתי פעילות" in the sheet, as the banner says', () => {
    show(true);
    fireEvent.click(screen.getByRole('button', { name: 'סיימתי פעילות…' }));
    expect(screen.getByRole('button', { name: /אישור|סיימתי/ })).toBeInTheDocument();
  });

  it('does not offer it while the mission goes on', () => {
    show(false);
    expect(screen.queryByRole('button', { name: 'סיימתי פעילות…' })).not.toBeInTheDocument();
  });
});

describe('MapSheet when collapsed', () => {
  const collapse = (taskStatus: 'searching' | null) => {
    const task = { ...participation, taskStatus };
    useSession.setState({ ...useSession.getInitialState(), token: 'tok', missionId: 'm', participation: task });
    render(<MapSheet assigned={task} polygons={[]} hasMission missionPaused={false} missionEnded={false} />, {
      wrapper: TestProviders,
    });
    fireEvent.click(screen.getByRole('button', { name: 'הקטן את החלונית' }));
  };

  it('keeps the task state and "התחל חיפוש" before the search starts', () => {
    collapse(null);
    expect(screen.getByRole('heading', { name: /שיבוץ לפוליגון/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'התחל חיפוש' })).toBeInTheDocument();
  });

  it('keeps the task state while searching, with no start button', () => {
    collapse('searching');
    expect(screen.getByRole('heading', { name: /בחיפוש/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'התחל חיפוש' })).toBeNull();
  });
});

describe('MapSheet with an assignment notice', () => {
  it('shrinks when asked, closing the notice', () => {
    const notice = { kind: 'assigned', polygonId: participation.polygonId } as const;
    useSession.setState({ ...useSession.getInitialState(), token: 'tok', missionId: 'm', participation });
    useSession.setState({ assignmentNotice: notice });
    render(<MapSheet assigned={participation} polygons={[]} hasMission missionPaused={false} missionEnded={false} />, {
      wrapper: TestProviders,
    });
    fireEvent.click(screen.getByRole('button', { name: 'הקטן את החלונית' }));
    expect(screen.getByRole('button', { name: 'הרחב את החלונית' })).toBeInTheDocument();
    expect(useSession.getState().assignmentNotice).toBeNull();
  });
});

describe('MapSheet beside the map', () => {
  it('has no handle to shrink it and scrolls its whole height', () => {
    useSession.setState({ ...useSession.getInitialState(), token: 'tok', missionId: 'm', participation });
    render(
      <MapSheet assigned={participation} polygons={[]} hasMission missionPaused={false} missionEnded={false} side />,
      { wrapper: TestProviders },
    );
    expect(screen.queryByRole('button', { name: 'הקטן את החלונית' })).not.toBeInTheDocument();
    expect(getComputedStyle(screen.getByTestId('map-sheet-body')).maxHeight).not.toMatch(/px$/);
    expect(screen.getByRole('button', { name: 'דווח על ממצא' })).toBeInTheDocument();
  });
});

describe("the missing person's details", () => {
  it('stay in reach outside the scrolling body, also when the sheet is shrunk', () => {
    useSession.setState({ ...useSession.getInitialState(), token: 'tok', missionId: 'm', participation });
    show(false);
    const details = () => screen.getByRole('button', { name: 'פרטי נעדר מלאים' });
    expect(screen.getByTestId('map-sheet-body')).not.toContainElement(details());
    fireEvent.click(screen.getByRole('button', { name: 'הקטן את החלונית' }));
    fireEvent.click(details());
    expect(push).toHaveBeenCalledWith('/missing-person', expect.anything());
  });
});
