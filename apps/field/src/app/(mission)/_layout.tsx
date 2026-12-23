import { size } from '@trace/design';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActiveSosBar } from '../../components/ActiveSosBar';
import { AlertBanners } from '../../components/AlertBanners';
import { useConnectivityWatch } from '../../connectivity';
import { TabButton } from '../../components/TabButton';
import { useMessagesInbox } from '../../messages/useMessagesInbox';
import { useOfflineDownload } from '../../offline/useOfflineDownload';
import { useVisibleTabs } from '../../navigation/useVisibleTabs';
import { useMissionLive } from '../../realtime';
import { useLocationTracking } from '../../tracking';
import { useGpsStatus } from '../../tracking/gpsStatus';
import { useTheme } from '../../theme';

/** The mission screens share the bottom tab bar of the wireframes (`.tcx-tabbar`) and the live connection. */
export default function MissionLayout() {
  const { color } = useTheme().theme;
  const { bottom } = useSafeAreaInsets();
  useConnectivityWatch();
  useMissionLive();
  useOfflineDownload();
  useLocationTracking();
  useGpsStatus();
  const { unread } = useMessagesInbox();
  const tabs = useVisibleTabs();

  return (
    <Tabs style={styles.fill}>
      <AlertBanners />
      {/* Its own insets: below an alert the screens must not pad the status bar a second time. */}
      <SafeAreaProvider>
        <TabSlot />
      </SafeAreaProvider>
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
            <TabButton label={tab.label} icon={tab.icon} tone={tab.tone} count={tab.name === 'messages' ? unread : 0} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', borderTopWidth: 1 },
});
