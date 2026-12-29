import { size } from '@trace/design';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActiveSosBar } from '../../components/ActiveSosBar';
import { AlertBanners } from '../../components/AlertBanners';
import { CriticalMessage } from '../../components/CriticalMessage';
import { useConnectivityWatch } from '../../connectivity';
import { TabButton } from '../../components/TabButton';
import { useMessagesInbox } from '../../messages/useMessagesInbox';
import { useOfflineDownload } from '../../offline/useOfflineDownload';
import { routes, tabs } from '../../navigation/routes';
import { useMissionLive } from '../../realtime';
import { useLocationTracking } from '../../tracking';
import { useGpsStatus } from '../../tracking/gpsStatus';
import { useTheme } from '../../theme';

/** The mission screens share the bottom tab bar (`.tcx-tabbar`) and the live connection. */
export default function MissionLayout() {
  const { color } = useTheme().theme;
  const { bottom } = useSafeAreaInsets();
  useConnectivityWatch();
  useMissionLive();
  useOfflineDownload();
  useLocationTracking();
  useGpsStatus();
  const { unread } = useMessagesInbox();

  return (
    <Tabs style={styles.fill}>
      <TabSlot style={styles.fill} />
      <ActiveSosBar />
      <TabList
        role="navigation"
        aria-label="ניווט ראשי"
        style={[
          styles.bar,
          {
            backgroundColor: color.surface,
            borderTopColor: color.border,
            height: size.tabbarH + bottom,
            paddingBottom: bottom,
          },
        ]}
      >
        {tabs.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
            <TabButton label={tab.label} icon={tab.icon} count={tab.name === 'messages' ? unread : 0} />
          </TabTrigger>
        ))}
        <TabTrigger name="sos" href={routes.sos} style={styles.hidden} />
      </TabList>
      {/* After the screens, so they are drawn over them. */}
      <AlertBanners />
      <CriticalMessage />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 }, // Also the slot: a tall screen must not push the bar off a small phone.
  bar: { flexDirection: 'row', borderTopWidth: 1 },
  // The SOS screen is opened from the red circle, not from the bar: its route stays, unshown.
  hidden: { display: 'none' },
});
