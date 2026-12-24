import { spacing, typography } from '@trace/design';
import type { OwnParticipation, MissionPolygon } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../theme';
import { StartSearchControls, type StartSearchControlsProps } from '../../AssignedTask/StartSearchControls';
import { missionStops, taskState } from '../../AssignedTask/taskState';

interface CollapsedTaskProps {
  participation: OwnParticipation;
  polygons: MissionPolygon[];
  missionPaused: boolean;
  start: StartSearchControlsProps;
}

/** What the shrunk sheet still says of the task: where the searcher stands, and "התחל חיפוש" until they press it. */
export function CollapsedTask({ participation, polygons, missionPaused, start }: CollapsedTaskProps) {
  const { color } = useTheme().theme;
  const { taskStatus, polygonId } = participation;
  const stopped = missionStops(taskStatus, missionPaused);
  const state = taskState(taskStatus, polygons.find((p) => p.id === polygonId)?.name);
  const notStarted = taskStatus !== 'searching' && taskStatus !== 'paused' && taskStatus !== 'finished';
  return (
    <View style={styles.task}>
      <Text accessibilityRole="header" style={[typography.code, { color: color.ink }]}>
        {stopped ? 'המסע מושהה' : state.title}
      </Text>
      {notStarted && !stopped ? <StartSearchControls {...start} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ task: { gap: spacing.space4 } });
