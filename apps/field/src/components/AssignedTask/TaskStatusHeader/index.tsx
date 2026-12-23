import { size, spacing, typography } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../theme';
import { Steps } from '../../Steps';
import { missionStops, TASK_PHASES, type TaskState } from '../taskState';

interface TaskStatusHeaderProps {
  state: TaskState;
  /** The task's status, which with `missionPaused` says whether the search is stopped. */
  status: string | null;
  /** The commander paused the whole mission: the search is stopped whatever the task says. */
  missionPaused: boolean;
  /** "מחפש אחד בפוליגון" and the like, under the title. */
  meta: string | null;
  /** The searcher's callsign, at the end of the title row. */
  trailing?: ReactNode;
}

/**
 * The top of the task card (Fm05 to Fm07): where the searcher is in the whole flow, the state in one word with its
 * color, and in two short lines what is happening now and what comes next.
 */
export function TaskStatusHeader({ state, status, missionPaused, meta, trailing }: TaskStatusHeaderProps) {
  const { color } = useTheme().theme;
  const stopped = missionStops(status, missionPaused);
  const tones = { ok: color.success, warn: color.warning, accent: color.accent, neutral: color.inkMuted };
  const dot = stopped ? color.warning : tones[state.tone];
  return (
    <View style={styles.header}>
      <Steps steps={TASK_PHASES} current={state.phase} />
      <View style={styles.titleRow}>
        <View style={[styles.dot, { backgroundColor: dot }]} />
        <View style={styles.grow}>
          <Text accessibilityRole="header" style={[typography.code, { color: color.ink }]}>
            {stopped ? 'המסע מושהה' : state.title}
          </Text>
          {meta ? <Text style={[typography.meta, { color: color.inkMuted }]}>{meta}</Text> : null}
        </View>
        {trailing}
      </View>
      {state.now && !stopped ? (
        <View accessibilityLiveRegion="polite" style={styles.lines}>
          <Text style={[typography.body, { color: color.inkSecondary }]}>
            <Text style={[typography.bodyStrong, { color: color.ink }]}>עכשיו: </Text>
            {state.now}
          </Text>
          <Text style={[typography.body, { color: color.inkSecondary }]}>
            <Text style={[typography.bodyStrong, { color: color.ink }]}>הבא: </Text>
            {state.next}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.space5 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  dot: { width: size.dot * 2, height: size.dot * 2, borderRadius: size.dot },
  grow: { flex: 1 },
  lines: { gap: spacing.space2 },
});
