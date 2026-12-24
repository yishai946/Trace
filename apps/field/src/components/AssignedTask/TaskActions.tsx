import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { missionStops } from './taskState';
import type { SearchFinishControlsProps } from './SearchFinishControls';
import { SearchFinishControls } from './SearchFinishControls';
import { SearchPauseControls, type SearchPauseControlsProps } from './SearchPauseControls';
import { StartSearchControls, type StartSearchControlsProps } from './StartSearchControls';

interface TaskActionsProps {
  status: string | null;
  /** Null when the caller shows "התחל חיפוש" itself, pinned where it is always in view. */
  start: StartSearchControlsProps | null;
  pause: Omit<SearchPauseControlsProps, 'paused'>;
  finish: SearchFinishControlsProps;
  /** The commander paused the mission: the server refuses Start, Resume and Finish until they resume it (UC-C15). */
  missionPaused?: boolean;
}

/** What the searcher can press for the task's status: Start Search, Pause or Resume and Finish, or nothing once finished. */
export function TaskActions({ status, start, pause, finish, missionPaused = false }: TaskActionsProps) {
  const { color } = useTheme().theme;
  if (missionStops(status, missionPaused)) {
    return (
      <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: color.inkMuted }]}>
        המנהל השהה את החיפוש. יש לחזור לנקודת הכינוס ולהמתין להודעת חידוש. מעקב המיקום כבוי. בחידוש המסע השיבוץ נשמר,
        ויהיה צורך ללחוץ שוב על 'התחל חיפוש'.
      </Text>
    );
  }
  if (status === 'searching' || status === 'paused') {
    return (
      <>
        <SearchPauseControls paused={status === 'paused'} {...pause} />
        {/* Finishing is never next to the main action: a gap while paused, a quiet link while searching. */}
        <View style={status === 'paused' ? styles.apart : undefined}>
          <SearchFinishControls {...finish} quiet={status === 'searching'} />
        </View>
      </>
    );
  }
  if (status === 'finished') {
    // The commander decides what comes next (UC-F08, decision 100): nothing to press here.
    return (
      <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: color.inkMuted }]}>
        החיפוש הסתיים. השיבוץ לפוליגון נשאר, והמנהל יחליט מה הלאה. מעקב המיקום כבוי.
      </Text>
    );
  }
  return start ? <StartSearchControls {...start} /> : null;
}

const styles = StyleSheet.create({ apart: { marginTop: spacing.space7 } });
