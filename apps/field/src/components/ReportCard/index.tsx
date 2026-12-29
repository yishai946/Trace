import { radius, size, spacing, stroke, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ReportItem } from '../../reports/reportItems';
import { useTheme } from '../../theme';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { ReportImage } from '../ReportImage';
import { CardMeta } from './CardMeta';
import { describeReport } from './describeReport';

export interface ReportCardProps {
  item: ReportItem;
  /** Open: the whole text, the photo and the place (wireframe Fm10, the selected `.tcx-report`). */
  selected: boolean;
  onPress: () => void;
  /** Opens the edit screen (UC-C11, decision 88). Offered on my own open report that the server already has. */
  onEdit?: () => void;
}

/**
 * One report of the polygon (UC-F11, Fm10) as a card: category, the text and who sent it when. Pressing it opens the
 * whole text, the photo and the place; pressing it again closes them. Editing your own report opens a separate screen.
 */
export function ReportCard({ item, selected, onPress, onEdit }: ReportCardProps) {
  const { color } = useTheme().theme;
  const { place, label } = describeReport(item);
  const waiting = <Badge tone="warn" icon="wifiOff" label="ממתין לסנכרון" />;

  const editable = item.mine && !item.pending && onEdit;
  const background = selected ? color.surfaceRaised : color.surfaceSunken;
  // The edit button is a sibling of the pressable part, not inside it: a button must not contain a button.
  return (
    <View style={[styles.card, { backgroundColor: background, borderColor: color.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: selected }}
        aria-expanded={selected}
        onPress={onPress}
        style={[styles.body, { backgroundColor: background }]}
      >
        <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>{item.typeLabel}</Text>
        <Text numberOfLines={selected ? undefined : 1} style={[typography.fieldBody, { color: color.ink }]}>
          {item.text}
        </Text>
        <CardMeta item={item} waiting={waiting} />
        {selected ? (
          <View style={styles.details}>
            <ReportImage url={item.photoUrl} />
            <Text style={[typography.fieldMeta, styles.place, { color: color.inkSecondary }]}>{place}</Text>
          </View>
        ) : null}
      </Pressable>
      {editable ? (
        <Button
          label="עריכה"
          accessibilityLabel={`עריכה: ${item.typeLabel}, ${item.time}`}
          size="sm"
          onPress={onEdit}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: size.cardRowH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space4,
    paddingVertical: spacing.space5,
    paddingHorizontal: spacing.space6,
    borderWidth: stroke.strokeHairline,
    borderRadius: radius.radiusXl,
  },
  body: { flex: 1, minHeight: size.touchTarget, gap: spacing.space1 },
  details: { flexDirection: 'row', gap: spacing.space5, paddingTop: spacing.space3 },
  place: { flex: 1, fontVariant: ['tabular-nums'] },
});
