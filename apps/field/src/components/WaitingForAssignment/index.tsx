import { radius, spacing } from '@trace/design';
import type { Mission, OwnParticipation } from '@trace/schemas';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NOT_UP_TO_DATE } from '../../mission/mapWarning';
import { toMissionArea } from '../../mission/missionArea';
import { useWideWindow } from '../../orientation/useWideWindow';
import { useTheme } from '../../theme';
import { pendingTokens } from '../../theme/pending';
import { MapTopBar } from '../MapTopBar';
import { MissionMap } from '../MissionMap';
import { Notice } from '../Notice';
import { ProfileInvite } from '../ProfileInvite';
import { ReadinessPermissions } from '../ReadinessPermissions';
import { WaitingState } from './WaitingState';

export interface WaitingForAssignmentProps {
  mission: Mission;
  participation: OwnParticipation;
  /** The mission is the copy saved on the phone and the server could not be reached (UC-F04). */
  notUpToDate?: boolean;
  /** The commander just took the searcher off a polygon (decision 136). */
  unassigned?: boolean;
}

/**
 * What a searcher sees between joining and being assigned (UC-F02 step 3, decision 31): the general map with the LKP
 * and the rally point, and under it that they wait and what to have ready. No other searcher appears anywhere on it.
 */
export function WaitingForAssignment({
  mission,
  participation,
  notUpToDate = false,
  unassigned = false,
}: WaitingForAssignmentProps) {
  const { theme } = useTheme();
  const { color } = theme;
  const wide = useWideWindow();
  const area = useMemo(() => toMissionArea([], mission), [mission]);

  return (
    <SafeAreaView
      testID="screen"
      edges={['top']}
      style={[styles.fill, wide && styles.row, { backgroundColor: color.surface }]}
    >
      <View style={styles.main}>
        <MapTopBar />
        <View style={styles.fill}>
          <MissionMap area={area} controls />
        </View>
      </View>
      {/* Sized to fit without scrolling; it scrolls only on a screen too short for it. */}
      <ScrollView
        testID="waiting-sheet"
        style={[
          wide ? styles.side : styles.sheet,
          { backgroundColor: color.surface, borderColor: color.border, boxShadow: theme.shadow.shadowPanel },
        ]}
        contentContainerStyle={styles.content}
      >
        <WaitingState callsign={participation.callsign} />
        {unassigned ? (
          <Notice tone="warn" live>
            המנהל הסיר אותך מהאזור.
          </Notice>
        ) : null}
        {notUpToDate ? (
          <Notice icon="wifiOff" tone="warn" live>
            {NOT_UP_TO_DATE}
          </Notice>
        ) : null}
        <ReadinessPermissions />
        <ProfileInvite />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row' },
  // The map keeps room for its controls, whatever the sheet holds.
  main: { flex: 1, minHeight: '32%' },
  sheet: {
    flexGrow: 0,
    flexShrink: 1,
    borderTopWidth: 1,
    borderTopStartRadius: radius.radiusXl,
    borderTopEndRadius: radius.radiusXl,
  },
  side: { flexGrow: 0, width: pendingTokens.mapSidePanelW, borderStartWidth: 1 },
  content: { gap: spacing.space4, padding: spacing.space6 },
});
