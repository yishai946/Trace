import { radius, size, spacing, stroke, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Badge, type BadgeTone } from '../Badge';
import { Icon, type IconName } from '../Icon';

export interface MissionRowProps {
  icon: IconName;
  title: string;
  /** The line under the name: the searcher's state now, or how an ended mission finished. */
  detail: string;
  badge?: { label: string; tone: BadgeTone };
  /** The mission the searcher is in: its accent border marks it, beside the section's own heading. */
  current?: boolean;
  onPress: () => void;
}

/** One mission in "המסעות שלי": a whole row that opens it. */
export function MissionRow({ icon, title, detail, badge, current = false, onPress }: MissionRowProps) {
  const { color } = useTheme().theme;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, badge?.label].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? color.surfaceRaised : color.surface,
          borderColor: current ? color.accent : color.borderStrong,
          borderWidth: current ? stroke.strokeStrong : stroke.strokeHairline,
        },
      ]}
    >
      <Icon name={icon} color={color.inkSecondary} size={size.iconLg} />
      <View style={styles.text}>
        <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>{title}</Text>
        <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>{detail}</Text>
      </View>
      {badge ? (
        <View>
          <Badge dot {...badge} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.controlHXxl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space5,
    paddingVertical: spacing.space4,
    paddingHorizontal: spacing.space6,
    borderRadius: radius.radiusLg,
  },
  text: { flex: 1 },
});
