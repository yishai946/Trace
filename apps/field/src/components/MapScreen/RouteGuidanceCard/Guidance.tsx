import { radius, size, spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useRouteGuidance } from '../../../mission/routeGuidance';
import {
  guidanceText,
  NO_POSITION,
  progressText,
  type GuidanceIcon,
} from '../../../mission/routeGuidance/guidanceText';
import { useTheme } from '../../../theme';
import { Icon, type IconName } from '../../Icon';

const ICONS: Record<GuidanceIcon, IconName> = {
  straight: 'arrowUp',
  left: 'turnLeft',
  right: 'turnRight',
  back: 'turnBack',
  warning: 'alert',
  break: 'flag',
  done: 'check',
};

/** What to do now along the route (#1032): the next turn, the way left, away from the route, the end. */
export function Guidance({ lines }: { lines: [number, number][][] }) {
  const { color } = useTheme().theme;
  const guidance = useRouteGuidance(lines);
  const { title, subtitle, icon } = guidance ? guidanceText(guidance) : NO_POSITION;
  const tone = !guidance || guidance.state === 'off' ? color.warning : color.border;
  return (
    <View style={styles.wrap} pointerEvents="none">
      <View
        accessibilityLiveRegion="polite"
        style={[styles.card, { backgroundColor: color.surface, borderColor: tone }]}
      >
        <View style={[styles.icon, { backgroundColor: color.surfaceRaised }]}>
          <Icon name={ICONS[icon]} color={color.ink} large />
        </View>
        <View style={styles.text}>
          <Text style={[typography.title, { color: color.ink }]}>{title}</Text>
          <Text style={[typography.meta, { color: color.inkSecondary }]}>{subtitle}</Text>
          {guidance && <Text style={[typography.caption, { color: color.inkMuted }]}>{progressText(guidance)}</Text>}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Above the reports and bell buttons at the foot of the map.
  wrap: {
    position: 'absolute',
    start: spacing.space6,
    end: spacing.space6,
    bottom: spacing.space6 + size.controlHLg + spacing.space4,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space5,
    padding: spacing.space5,
    borderRadius: radius.radiusXl,
    borderWidth: 1,
  },
  icon: {
    width: size.controlHLg,
    height: size.controlHLg,
    borderRadius: radius.radiusMd,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.space1 },
});
