import { radius, spacing } from '@trace/design';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { ComponentProps } from 'react';
import { openScreen } from '../../../navigation/navigate';
import { routes } from '../../../navigation/routes';
import { useSearchFinish } from '../../../mission/useSearchFinish';
import { useSearchPause } from '../../../mission/useSearchPause';
import { useStartSearch } from '../../../mission/useStartSearch';
import { useSession } from '../../../state/session';
import { useTheme } from '../../../theme';
import { pendingTokens } from '../../../theme/pending';
import { AssignedTask } from '../../AssignedTask';
import { Button } from '../../Button';
import { FinishActivity } from '../../FinishActivity';
import { OfflineDownload } from '../../OfflineDownload';
import { PendingReports } from '../../PendingReports';
import { SheetToggle } from '../SheetToggle';
import { CollapsedTask } from './CollapsedTask';
import { SheetActions } from './SheetActions';

/** The most of the screen the sheet may take, so the map stays visible above it. */
const MAX_SHEET_SHARE = 0.45;

type Task = ComponentProps<typeof AssignedTask>;

interface MapSheetProps {
  /** The searcher's participation while a polygon is assigned to them. */
  assigned: Task['participation'] | null;
  polygons: Task['polygons'];
  /** Without a mission loaded, the missing person's details have nowhere to open. */
  hasMission: boolean;
  /** The commander paused the mission: the personal Resume stays hidden (UC-C15). */
  missionPaused: boolean;
  /** The commander ended the mission, located or stopped: "סיימתי פעילות" is offered here, not only under "עוד". */
  missionEnded: boolean;
  /** Beside the map on a wide screen: the full height, and nothing to shrink. */
  side?: boolean;
}

/** Under the map the sheet's body is capped; beside it, it takes the height there is. */
function bodyStyle(side: boolean, collapsed: boolean, height: number) {
  if (side) return styles.sideBody;
  return [styles.body, collapsed && styles.hidden, { maxHeight: height * MAX_SHEET_SHARE }];
}

/** The sheet under the map (Fm04 to Fm06): the assigned task, reports waiting to send, and the searcher's actions. */
export function MapSheet({ assigned, polygons, hasMission, missionPaused, missionEnded, side = false }: MapSheetProps) {
  const router = useRouter();
  const { theme } = useTheme();
  const { color } = theme;
  const missionId = useSession((s) => s.missionId);
  const notice = useSession((s) => s.assignmentNotice);
  const dismissNotice = useSession((s) => s.dismissAssignmentNotice);
  const startSearch = useStartSearch();
  const searchPause = useSearchPause();
  const searchFinish = useSearchFinish();
  const [wantsCollapsed, setCollapsed] = useState(false);
  // An error or a notice opens the sheet again: it must not stay hidden behind the handle.
  const message = [notice, missionEnded, startSearch.error, searchPause.error, searchFinish.error].some(Boolean);
  const collapsed = wantsCollapsed && !message && !side;
  const { height } = useWindowDimensions();
  const showsDetails = hasMission && !collapsed;
  return (
    <View
      testID="map-sheet"
      style={[
        styles.sheet,
        side ? styles.side : styles.bottom,
        { backgroundColor: color.surface, borderColor: color.border, boxShadow: theme.shadow.shadowPanel },
      ]}
    >
      <SheetToggle hidden={side} collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      {collapsed && assigned ? (
        <CollapsedTask
          participation={assigned}
          polygons={polygons}
          missionPaused={missionPaused}
          start={{ onStartSearch: startSearch.start, starting: startSearch.starting, startError: startSearch.error }}
        />
      ) : null}
      {/* What does not fit scrolls; the two main actions below stay in reach. */}
      <ScrollView
        testID="map-sheet-body"
        style={bodyStyle(side, collapsed, height)}
        contentContainerStyle={styles.bodyContent}
      >
        <OfflineDownload hideWhenReady />
        {assigned && !collapsed ? (
          <AssignedTask
            participation={assigned}
            polygons={polygons}
            notice={notice}
            onDismissNotice={dismissNotice}
            onStartSearch={startSearch.start}
            starting={startSearch.starting}
            startError={startSearch.error}
            missionPaused={missionPaused}
            onPause={searchPause.pause}
            onResume={searchPause.resume}
            pausing={searchPause.pending}
            pauseError={searchPause.error}
            onFinish={searchFinish.finish}
            finishing={searchFinish.pending}
            finishError={searchFinish.error}
          />
        ) : null}
        <PendingReports missionId={missionId} />
        {missionEnded ? <FinishActivity /> : null}
      </ScrollView>
      <SheetActions assigned={!!assigned} />
      {/* The missing person's details stay one tap away for the whole mission (UC-F04, decision 33). */}
      {showsDetails ? (
        <Button label="פרטי נעדר מלאים" variant="ghost" onPress={() => openScreen(router, routes.missingPerson)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 0 },
  sideBody: { flex: 1 },
  bodyContent: { gap: spacing.space4 },
  hidden: { display: 'none' },
  sheet: { gap: spacing.space4, padding: spacing.space6, borderWidth: 1, borderBottomWidth: 0 },
  bottom: { flexShrink: 1, borderTopStartRadius: radius.radiusXl, borderTopEndRadius: radius.radiusXl },
  side: { width: pendingTokens.mapSidePanelW, borderTopWidth: 0 },
});
