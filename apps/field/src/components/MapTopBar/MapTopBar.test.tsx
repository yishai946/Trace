import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Outbox from '../../outbox';
import { MapTopBar } from '.';
import { useConnectivity } from '../../connectivity';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';
import { useLocationSent } from '../../tracking/locationSent';

const dial = vi.hoisted(() => vi.fn(async () => true));
const mission = vi.hoisted(() => ({ phone: '050-0000000' as string | null }));
const waiting = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../phone', () => ({ dial }));
vi.mock('expo-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../navigation/useSosAvailable', () => ({ useSosAvailable: () => true }));
vi.mock('../../mission/queries', () => ({
  useMission: () => ({ data: { commander: { phoneNumber: mission.phone } } }),
}));
vi.mock('../../outbox', async (original) => ({
  ...(await original<typeof Outbox>()),
  pendingReportCount: async () => waiting.count,
}));

const show = async () => {
  render(<MapTopBar />, { wrapper: TestProviders });
  // The count of waiting reports is read from the phone.
  await act(async () => undefined);
};

beforeEach(() => {
  dial.mockClear();
  dial.mockResolvedValue(true);
  mission.phone = '050-0000000';
  waiting.count = 0;
  useConnectivity.setState({ online: true });
  useLocationSent.setState({ at: null });
  useSession.setState({ ...useSession.getInitialState(), tracking: true });
});

describe('MapTopBar (#1138)', () => {
  it('has the SOS circle and calls the commander (decision 79)', async () => {
    await show();
    expect(screen.getByText('SOS')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'התקשר למנהל' }));
    expect(dial).toHaveBeenCalledWith('050-0000000');
  });

  it('says so when the dialer does not open', async () => {
    dial.mockResolvedValue(false);
    await show();
    fireEvent.click(screen.getByRole('button', { name: 'התקשר למנהל' }));
    expect(await screen.findByText(/לא ניתן לפתוח את החייגן/)).toBeInTheDocument();
  });

  it('offers no call while the commander has no phone', async () => {
    mission.phone = null;
    await show();
    expect(screen.queryByRole('button', { name: 'התקשר למנהל' })).not.toBeInTheDocument();
  });

  it('counts the time since the location was sent', async () => {
    vi.useFakeTimers();
    try {
      useLocationSent.setState({ at: Date.now() - 3_000 });
      render(<MapTopBar />, { wrapper: TestProviders });
      expect(screen.getByText('המיקום נשלח למנהל')).toBeInTheDocument();
      expect(screen.getByText('לפני 3 שנ׳')).toBeInTheDocument();
      act(() => void vi.advanceTimersByTime(5_000));
      expect(screen.getByText('לפני 8 שנ׳')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('says how many reports wait without a connection', async () => {
    waiting.count = 2;
    useConnectivity.setState({ online: false });
    await show();
    expect(screen.getByText('לא מקוון, נשמר בטלפון')).toBeInTheDocument();
    expect(screen.getByText('2 דיווחים מחכים')).toBeInTheDocument();
  });

  it('shows the battery once it was read', async () => {
    await show();
    expect(screen.queryByLabelText(/סוללה/)).not.toBeInTheDocument();
    act(() => useSession.setState({ batteryLevel: 86 }));
    expect(screen.getByLabelText('סוללה 86%')).toBeInTheDocument();
    const color = getComputedStyle(screen.getByText(/86%/)).color;
    act(() => useSession.setState({ batteryLevel: 10 }));
    expect(getComputedStyle(screen.getByText(/10%/)).color).not.toBe(color);
  });
});
