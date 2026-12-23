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
import { AssignedTask } from '../../AssignedTask';
import { Button } from '../../Button';
import { FinishActivity } from '../../FinishActivity';
import { OfflineDownload } from '../../OfflineDownload';
import { PendingReports } from '../../PendingReports';
import { SheetToggle } from '../SheetToggle';
import { CollapsedTask } from './CollapsedTask';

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
}

/** The sheet under the map (Fm04 to Fm06): the assigned task, reports waiting to send, and the searcher's actions. */
export function MapSheet({ assigned, polygons, hasMission, missionPaused, missionEnded }: MapSheetProps) {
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
  const message = !!(notice || missionEnded || startSearch.error || searchPause.error || searchFinish.error);
  const collapsed = wantsCollapsed && !message;
  const { height } = useWindowDimensions();
  return (
    <View
      testID="map-sheet"
      style={[
        styles.sheet,
        { backgroundColor: color.surface, borderColor: color.border, boxShadow: theme.shadow.shadowPanel },
      ]}
    >
      <SheetToggle collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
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
        style={[styles.body, collapsed && styles.hidden, { maxHeight: height * MAX_SHEET_SHARE }]}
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
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button
            label="דיווח"
            // One primary action per area: Start Search while assigned.
            variant={assigned ? 'secondary' : 'primary'}
            size="lg"
            block
            icon="plus"
            onPress={() => openScreen(router, routes.report)}
          />
        </View>
        <View style={styles.action}>
          <Button label="תצפית" size="lg" block icon="sighting" onPress={() => openScreen(router, routes.sighting)} />
        </View>
      </View>
      {/* The missing person's details stay one tap away for the whole mission (UC-F04, decision 33). */}
      {hasMission && !collapsed ? (
        <Button label="פרטי נעדר מלאים" variant="ghost" onPress={() => openScreen(router, routes.missingPerson)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 0 },
  bodyContent: { gap: spacing.space4 },
  hidden: { display: 'none' },
  actions: { flexDirection: 'row', gap: spacing.space4 },
  action: { flex: 1 },
  sheet: {
    flexShrink: 1,
    gap: spacing.space4,
    padding: spacing.space6,
    borderTopStartRadius: radius.radiusXl,
    borderTopEndRadius: radius.radiusXl,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
});
