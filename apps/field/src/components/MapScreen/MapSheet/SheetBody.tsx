import { spacing } from '@trace/design';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { useSession } from '../../../state/session';
import { FinishActivity } from '../../FinishActivity';
import { OfflineDownload } from '../../OfflineDownload';
import { PendingReports } from '../../PendingReports';

/** The most of the screen the body may take, so the map stays visible above the sheet. */
const MAX_BODY_SHARE = 0.35;

interface SheetBodyProps {
  /** The search is over: "סיימתי פעילות" is what is left to do (UC-F15). */
  over: boolean;
  /** Beside the map, where it takes the height there is. */
  side: boolean;
}

/** What the sheet says beyond the state and its actions, only while there is something to say; what does not fit scrolls. */
export function SheetBody({ over, side }: SheetBodyProps) {
  const missionId = useSession((s) => s.missionId);
  const { height } = useWindowDimensions();
  return (
    <ScrollView
      testID="map-sheet-body"
      persistentScrollbar
      style={[styles.body, side ? null : { maxHeight: height * MAX_BODY_SHARE }]}
      contentContainerStyle={styles.content}
    >
      <OfflineDownload hideWhenReady />
      <PendingReports missionId={missionId} />
      {over ? <FinishActivity /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 0, flexShrink: 1 },
  content: { gap: spacing.space4 },
});
