import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadinessPermissions } from '.';
import { useOfflineState } from '../../offline/state';
import type { OfflineStep } from '../../offline/store';
import type { FieldPermissions } from '../../permissions/devicePermissions';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const MISSION = '00000000-0000-4000-8000-000000000001';
const FULL: OfflineStep[] = ['mission', 'photo', 'polygons', 'map'];

const device = vi.hoisted(() => ({ read: vi.fn(), request: vi.fn() }));
vi.mock('../../permissions/devicePermissions', () => ({
  readPermissions: device.read,
  requestPermission: device.request,
}));

const permissions = (override: Partial<FieldPermissions> = {}): FieldPermissions => ({
  location: 'granted',
  backgroundLocation: 'granted',
  push: 'granted',
  camera: 'ask',
  ...override,
});

function showing(saved: OfflineStep[], given: Partial<FieldPermissions> = {}) {
  device.read.mockResolvedValue(permissions(given));
  useSession.setState({ missionId: MISSION });
  useOfflineState.setState({ missionId: MISSION, saved, loaded: true, running: false, failed: false, refused: false });
  return render(<ReadinessPermissions />, { wrapper: TestProviders });
}

beforeEach(() => {
  device.read.mockReset();
  device.request.mockReset();
});

afterEach(() => {
  useSession.setState({ missionId: null });
  useOfflineState.setState({ missionId: null, saved: [], loaded: false, failed: false });
});

const count = (done: number) => `\u2066${done}\u2069 מתוך \u20664\u2069`;

describe('ReadinessPermissions', () => {
  it('offers no permission button until the phone says what it allows', () => {
    device.read.mockReturnValue(new Promise(() => {}));
    render(<ReadinessPermissions />, { wrapper: TestProviders });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText(/מתוך/)).not.toBeInTheDocument();
  });

  it('lists the four items, counts the done ones and offers a button on the open ones', async () => {
    showing(FULL, { backgroundLocation: 'ask', push: 'ask' });
    expect(await screen.findByRole('button', { name: 'אשר מיקום' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText(count(1))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'אשר התראות' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'אשר מצלמה' })).toBeInTheDocument();
    expect(screen.getByText(/^\s*רשות$/)).toBeInTheDocument();
  });

  it.each([
    ['אשר מיקום', { location: 'ask', backgroundLocation: 'blocked' }, 'location'],
    ['אשר מיקום', { backgroundLocation: 'ask' }, 'backgroundLocation'],
    ['אשר התראות', { push: 'ask' }, 'push'],
    ['אשר מצלמה', {}, 'camera'],
  ] as const)('asks the phone when "%s" is pressed', async (name, given, permission) => {
    showing(FULL, given);
    fireEvent.click(await screen.findByRole('button', { name }));
    await waitFor(() => expect(device.request).toHaveBeenCalledWith(permission));
  });

  it('says in words which items are done and which are missing', async () => {
    showing(FULL, { push: 'ask' });
    await screen.findByRole('button', { name: 'אשר התראות' });
    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0]!).getByRole('img', { name: 'בוצע' })).toBeInTheDocument();
    expect(within(rows[2]!).getByRole('img', { name: 'חסר' })).toBeInTheDocument();
  });

  it('sends a searcher who refused for good to the phone settings', async () => {
    showing(FULL, { location: 'blocked' });
    expect(await screen.findByRole('button', { name: 'פתח הגדרות עבור מיקום' })).toBeInTheDocument();
  });

  it('does not call the search blocked when only the camera is open', async () => {
    showing(FULL);
    expect(await screen.findByText(count(3))).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says the search is blocked while a required item is open', async () => {
    showing(FULL, { push: 'blocked' });
    expect(await screen.findByRole('alert')).toHaveTextContent('"התחל חיפוש" חסום');
  });

  it('shows the download progress as an item', async () => {
    showing(['mission']);
    expect(await screen.findByRole('progressbar', { name: 'התקדמות ההורדה' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('חסום');
  });

  it.each([
    [false, /ההורדה נקטעה/],
    [true, /ההורדה נכשלה/],
  ])('offers to try a failed download again (refused: %s)', async (refused, text) => {
    showing(['mission']);
    act(() => useOfflineState.setState({ failed: true, refused }));
    expect(screen.getByText(text)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(useOfflineState.getState().attempt).toBeGreaterThan(0);
  });

  it('keeps the warning and the count out while the device has not said what it holds', async () => {
    showing([], { location: 'ask' });
    act(() => useOfflineState.setState({ loaded: false }));
    await screen.findByRole('button', { name: 'אשר מיקום' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/מתוך/)).not.toBeInTheDocument();
  });
});
