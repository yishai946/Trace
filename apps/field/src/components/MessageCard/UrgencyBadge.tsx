import { radius, size, spacing, typography } from '@trace/design';
import type { MessageUrgency } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';

const labels: Record<MessageUrgency, string> = { normal: 'רגילה', important: 'חשובה', critical: 'קריטית' };

/** The urgency of an important or critical message, outlined in its color. The word and the icon carry it. */
export function UrgencyBadge({ urgency }: { urgency: Exclude<MessageUrgency, 'normal'> }) {
  const { color } = useTheme().theme;
  const critical = urgency === 'critical';
  const ink = critical ? color.dangerInk : color.warning;
  return (
    <View style={[styles.badge, { borderColor: critical ? color.danger : color.warning }]}>
      <Icon name={critical ? 'alert' : 'hazard'} color={ink} size={size.iconMd} />
      <Text style={[typography.fieldMeta, styles.label, { color: ink }]}>{labels[urgency]}</Text>
    </View>
  );
}

export const urgencyLabel = labels;

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space2,
    minHeight: size.badgeH,
    paddingHorizontal: spacing.space3,
    borderRadius: radius.radiusSm,
    borderWidth: 1,
  },
  label: { fontWeight: typography.fieldBodyStrong.fontWeight },
});
