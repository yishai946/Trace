import { radius, size, spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { isLowBattery } from '../../mission/mapWarning';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';
import { useLocationStatus } from './useLocationStatus';

/** One line that says whether the commander gets the searcher's location now, what waits offline, and the battery. */
export function MapStatusLine() {
  const { color } = useTheme().theme;
  const { tone, title, detail } = useLocationStatus();
  const batteryLevel = useSession((s) => s.batteryLevel);
  const dot = { ok: color.success, warn: color.warning, off: color.inkMuted }[tone];
  const batteryColor = isLowBattery(batteryLevel) ? color.warning : color.inkSecondary;
  return (
    <View testID="map-status" style={[styles.line, { backgroundColor: color.surfaceSunken }]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <View style={styles.text}>
        {/* Only the state is announced when it changes, not every second that passes. */}
        <Text accessibilityLiveRegion="polite" style={[typography.fieldMeta, styles.title, { color: color.ink }]}>
          {title}
        </Text>
        <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>{detail}</Text>
      </View>
      {batteryLevel === null ? null : (
        <View accessible accessibilityLabel={`סוללה ${batteryLevel}%`} style={styles.battery}>
          <Icon name="battery" color={batteryColor} large />
          <Text style={[typography.fieldMeta, { color: batteryColor }]}>{ltr(`${batteryLevel}%`)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flex: 1,
    minHeight: size.sosBadge,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space4,
    paddingHorizontal: spacing.space5,
    paddingVertical: spacing.space2,
    borderRadius: radius.radiusLg,
  },
  dot: { width: spacing.space5, height: spacing.space5, borderRadius: spacing.space5 / 2 },
  text: { flex: 1 },
  title: { fontWeight: typography.fieldBodyStrong.fontWeight },
  battery: { alignItems: 'center' },
});
