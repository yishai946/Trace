import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { describe, expect, it, vi } from 'vitest';
import MissionLayout from '../app/(mission)/_layout';
import { TestProviders } from '../test/providers';

const Box = ({ children }: { children?: ReactNode }) => <View>{children}</View>;
vi.mock('expo-router/ui', () => ({
  Tabs: ({ children }: { children: ReactNode }) => <Box>{children}</Box>,
  TabList: ({ children }: { children: ReactNode }) => <Box>{children}</Box>,
  TabTrigger: () => null,
  TabSlot: ({ style }: { style?: ViewStyle }) => <View testID="tab-slot" style={style} />,
}));
vi.mock('../components/ActiveSosBar', () => ({ ActiveSosBar: () => null }));
vi.mock('../components/AlertBanners', () => ({ AlertBanners: () => null }));
vi.mock('../components/CriticalMessage', () => ({ CriticalMessage: () => null }));
vi.mock('../connectivity', () => ({ useConnectivityWatch: () => undefined }));
vi.mock('../messages/useMessagesInbox', () => ({ useMessagesInbox: () => ({ unread: 0 }) }));
vi.mock('../offline/useOfflineDownload', () => ({ useOfflineDownload: () => undefined }));
vi.mock('../realtime', () => ({ useMissionLive: () => undefined }));
vi.mock('../tracking', () => ({ useLocationTracking: () => undefined }));
vi.mock('../tracking/gpsStatus', () => ({ useGpsStatus: () => undefined }));

describe('the tab bar (#1196)', () => {
  it('stays on screen: the screens take only the room above it, so a long list scrolls', () => {
    render(<MissionLayout />, { wrapper: TestProviders });
    // Without it the slot is as tall as its content on the web and pushes the bar below the screen.
    expect(getComputedStyle(screen.getByTestId('tab-slot')).flexGrow).toBe('1');
  });
});
