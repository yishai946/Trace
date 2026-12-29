import { radius, spacing, stroke, typography } from '@trace/design';
import type { MissionPolygon } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { isolate } from '../../../i18n/rtl';
import type { AssignmentNotice } from '../../../state/session';
import { useTheme } from '../../../theme';
import { Button } from '../../Button';

/** What the commander's change of the assignment says; the end of the activity has its own screen. */
function noticeText(kind: AssignmentNotice['kind'], to: string): string {
  if (kind === 'moved') return `השיבוץ שונה ${to}. המשימה הקודמת נשמרה.`;
  if (kind === 'resumed') return "המסע חודש. יש ללחוץ שוב על 'התחל חיפוש' כדי לחזור לחפש.";
  // A searcher taken off their polygon waits on the other screen; here it shows only until that screen takes over.
  if (kind === 'unassigned') return 'השיבוץ שלך בוטל.';
  return `המנהל שיבץ אותך ${to}.`;
}

interface AssignmentNoticeCardProps {
  notice: AssignmentNotice | null;
  polygons: MissionPolygon[];
  onDismiss: () => void;
}

/** The commander assigned or moved the searcher while the app was open (UC-F05), until they say they saw it. */
export function AssignmentNoticeCard({ notice, polygons, onDismiss }: AssignmentNoticeCardProps) {
  const { color } = useTheme().theme;
  if (!notice) return null;
  const name = polygons.find((p) => p.id === notice.polygonId)?.name;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.notice, { borderColor: color.accent }]}
    >
      <Text style={[typography.fieldBody, styles.text, { color: color.ink }]}>
        {noticeText(notice.kind, name ? `לפוליגון ${isolate(name)}` : 'לפוליגון')}
      </Text>
      <Button label="הבנתי" size="sm" onPress={onDismiss} />
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space4,
    padding: spacing.space5,
    borderWidth: stroke.strokeStrong,
    borderRadius: radius.radiusMd,
  },
  text: { flex: 1 },
});
