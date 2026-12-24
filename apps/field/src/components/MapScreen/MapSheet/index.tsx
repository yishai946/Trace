import { radius, spacing } from '@trace/design';
import { useRouter } from 'expo-router';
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
import { StartSearchControls } from '../../AssignedTask/StartSearchControls';
import { Button } from '../../Button';
import { FinishActivity } from '../../FinishActivity';
import { OfflineDownload } from '../../OfflineDownload';
import { PendingReports } from '../../PendingReports';
import { SheetToggle } from '../SheetToggle';
import { CollapsedTask } from './CollapsedTask';
import { SheetActions } from './SheetActions';
import { useSheetCollapse } from './useSheetCollapse';
import { useStartPinned } from './useStartPinned';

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

const placement = (side: boolean) => (side ? styles.side : styles.bottom);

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
  const startSearch = useStartSearch();
  const searchPause = useSearchPause();
  const searchFinish = useSearchFinish();
  const {
    collapsed: shrunk,
    toggle,
    notice,
    dismissNotice,
  } = useSheetCollapse(!!(missionEnded || startSearch.error || searchPause.error || searchFinish.error));
  const collapsed = shrunk && !side;
  const { height } = useWindowDimensions();
  const startPinned = useStartPinned(assigned ? assigned.taskStatus : undefined, missionPaused, collapsed);
  return (
    <View
      testID="map-sheet"
      style={[
        styles.sheet,
        placement(side),
        { backgroundColor: color.surface, borderColor: color.border, boxShadow: theme.shadow.shadowPanel },
      ]}
    >
      <SheetToggle hidden={side} collapsed={collapsed} onToggle={toggle} />
      {collapsed && assigned ? (
        <CollapsedTask participation={assigned} polygons={polygons} missionPaused={missionPaused} />
      ) : null}
      {/* What does not fit scrolls; a ready "התחל חיפוש" and the two main actions stay in reach. */}
      <ScrollView
        testID="map-sheet-body"
        persistentScrollbar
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
            startPinned={startPinned}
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
        {/* The missing person's details stay one tap away for the whole mission (UC-F04, decision 33). */}
        {hasMission && !collapsed ? (
          <Button label="פרטי נעדר מלאים" variant="ghost" onPress={() => openScreen(router, routes.missingPerson)} />
        ) : null}
      </ScrollView>
      {startPinned ? (
        <StartSearchControls
          onStartSearch={startSearch.start}
          starting={startSearch.starting}
          startError={startSearch.error}
        />
      ) : null}
      <SheetActions assigned={!!assigned} />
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
