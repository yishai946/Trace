import type { LngLat } from '@trace/geo';
import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useRouteGuidance } from '../../../mission/routeGuidance';
import {
  guidanceText,
  NO_POSITION,
  remainingText,
  type GuidanceIcon,
} from '../../../mission/routeGuidance/guidanceText';
import { useTheme } from '../../../theme';
import type { IconName } from '../../Icon';
import { Meter } from '../../Meter';
import { useMapFocus } from '../../MissionMap/mapFocus';
import { NoticeCard } from './NoticeCard';

const ICONS: Record<GuidanceIcon, IconName> = {
  straight: 'arrowUp',
  left: 'turnLeft',
  right: 'turnRight',
  back: 'turnBack',
  warning: 'alert',
  break: 'flag',
  done: 'check',
};

/**
 * What to do now along the scan route (#1032), from the phone's position and the saved route: the next turn, how far
 * the searcher strayed from it (#606) or its end, with the progress. "הצג" shows on the map the point it speaks of.
 */
export function GuidanceNotice({ lines }: { lines: LngLat[][] }) {
  const { color } = useTheme().theme;
  const guidance = useRouteGuidance(lines);
  const focus = useMapFocus((s) => s.focus);
  const { title, subtitle, icon } = guidance ? guidanceText(guidance) : NO_POSITION;
  const target = guidance?.targetPoint;
  const off = guidance?.state === 'off';
  return (
    <NoticeCard
      tone={!guidance || off ? 'warning' : 'neutral'}
      icon={ICONS[icon]}
      title={title}
      detail={subtitle}
      action={
        target && {
          label: 'הצג',
          accessibilityLabel: off ? 'הצג על המפה את הנקודה הקרובה במסלול' : 'הצג על המפה את הקטע הבא',
          onPress: () => focus(target),
        }
      }
    >
      {guidance && !off ? (
        <View style={styles.progress}>
          <View style={styles.meter}>
            <Meter percent={guidance.doneShare * 100} label="התקדמות במסלול" />
          </View>
          <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>
            {remainingText(guidance.remainingMeters)}
          </Text>
        </View>
      ) : null}
    </NoticeCard>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  meter: { flex: 1 },
});
