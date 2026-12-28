import { isolate } from '../../i18n/rtl';
import { radius, spacing, typography } from '@trace/design';
import type { MissionPolygon, OwnParticipation } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { useSession, type AssignmentNotice } from '../../state/session';
import { useConnectivity } from '../../connectivity';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { CallsignChip } from '../CallsignChip';
import { TaskActions } from './TaskActions';
import { TaskStatusHeader } from './TaskStatusHeader';
import { taskState } from './taskState';

/** What the commander's change of the assignment says; the end of the activity has its own screen. */
function noticeText(kind: AssignmentNotice['kind'], to: string): string {
  if (kind === 'moved') return `השיבוץ שונה ${to}. המשימה הקודמת נשמרה.`;
  if (kind === 'resumed') return "המסע חודש. יש ללחוץ שוב על 'התחל חיפוש' כדי לחזור לחפש.";
  // A searcher taken off their polygon waits on the other screen; here it shows only until that screen takes over.
  if (kind === 'unassigned') return 'השיבוץ שלך בוטל.';
  return `המנהל שיבץ אותך ${to}.`;
}

export interface AssignedTaskProps {
  participation: OwnParticipation;
  polygons: MissionPolygon[];
  /** The commander assigned or moved the searcher while the app was open. */
  notice: AssignmentNotice | null;
  onDismissNotice: () => void;
  /** The caller shows "התחל חיפוש" outside this block, so it is not drawn here. */
  startPinned?: boolean;
  /** Starts the search (UC-F06). Without it, or before the offline package is saved, the button stays disabled. */
  onStartSearch?: () => void;
  /** The start is on its way to the server: no second tap. */
  starting?: boolean;
  /** Why the last start failed, in Hebrew; the searcher can press again. */
  startError?: string | null;
  /** The commander paused the mission (UC-C15): the personal Resume is hidden until they resume it. */
  missionPaused?: boolean;
  /** Personal Pause and Resume (UC-F07). Without them the buttons stay disabled. */
  onPause?: () => void;
  onResume?: () => void;
  /** A pause or resume is on its way to the server: no second tap. */
  pausing?: boolean;
  /** Why the last pause or resume failed, in Hebrew. */
  pauseError?: string | null;
  /** "סיימתי חיפוש" (UC-F08). Without it the button stays disabled. */
  onFinish?: () => void;
  /** The finish is on its way to the server: no second tap. */
  finishing?: boolean;
  /** Why the last finish failed, in Hebrew. */
  finishError?: string | null;
}

/**
 * Fm05: the polygon the commander assigned and the task in it (UC-F05). The searcher stays Assigned, at Ready, until
 * they press Start Search: getting there is not searching (decision 28), so nothing counts toward Coverage before.
 */
export function AssignedTask({
  participation,
  polygons,
  notice,
  onDismissNotice,
  missionPaused = false,
  startPinned = false,
  onStartSearch,
  starting = false,
  startError = null,
  onPause,
  onResume,
  pausing = false,
  pauseError = null,
  onFinish,
  finishing = false,
  finishError = null,
}: AssignedTaskProps) {
  const { color } = useTheme().theme;
  const polygon = polygons.find((p) => p.id === participation.polygonId);
  // Right after an assignment the polygon list may still be loading: say it without a name rather than a wrong one.
  const name = polygon?.name;
  const noticeName = polygons.find((p) => p.id === notice?.polygonId)?.name;
  const to = (polygonName: string | undefined) => (polygonName ? `לפוליגון ${isolate(polygonName)}` : 'לפוליגון');

  const gpsLost = useSession((s) => s.gpsAvailable === false);
  const offline = useConnectivity((s) => s.online === false);
  const state = taskState(participation.taskStatus, name, { offline, gpsLost });
  return (
    <View style={styles.task} accessibilityLabel="המשימה שלי">
      {notice ? (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.notice, { borderColor: color.accent }]}
        >
          <Text style={[typography.body, styles.grow, { color: color.ink }]}>
            {noticeText(notice.kind, to(noticeName))}
          </Text>
          <Button label="הבנתי" variant="ghost" onPress={onDismissNotice} />
        </View>
      ) : null}
      <TaskStatusHeader
        state={state}
        status={participation.taskStatus}
        missionPaused={missionPaused}
        meta={
          polygon
            ? polygon.activeSearchers === 1
              ? 'מחפש אחד בפוליגון'
              : `${polygon.activeSearchers} מחפשים בפוליגון`
            : null
        }
        trailing={<CallsignChip callsign={participation.callsign} />}
      />
      <TaskActions
        status={participation.taskStatus}
        missionPaused={missionPaused}
        start={startPinned ? null : { onStartSearch, starting, startError }}
        pause={{ onPause, onResume, pending: pausing, error: pauseError }}
        finish={{ onFinish, pending: finishing, error: finishError }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  task: { gap: spacing.space5 },
  grow: { flex: 1 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space4,
    paddingVertical: spacing.space2,
    paddingStart: spacing.space5,
    borderWidth: 1,
    borderRadius: radius.radiusMd,
  },
});
