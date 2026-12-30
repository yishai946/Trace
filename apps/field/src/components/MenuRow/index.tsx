import { radius, size, spacing, stroke, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Badge, type BadgeTone } from '../Badge';
import { Icon, type IconName } from '../Icon';

export interface MenuRowProps {
  icon: IconName;
  title: string;
  /** What is behind the row, or its state. */
  detail: string;
  badge?: { label: string; tone: BadgeTone };
  /** What the searcher is in now: an accent border, beside the section's own heading. */
  current?: boolean;
  /** Without it the row only tells a state. */
  onPress?: () => void;
}

/** A large row of "עוד" and "המסעות שלי": an icon, a name and one quiet line under it. */
export function MenuRow({ icon, title, detail, badge, current = false, onPress }: MenuRowProps) {
  const { color } = useTheme().theme;
  const box = [
    styles.row,
    // On the plain surface when current, so the badge's chip still shows against it in both themes.
    {
      backgroundColor: current ? color.surface : color.surfaceSunken,
      borderColor: current ? color.accent : color.border,
    },
    current && styles.current,
  ];
  const content = (
    <>
      <Icon name={icon} color={color.ink} size={size.iconXl} />
      <View style={styles.text}>
        <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>{title}</Text>
        <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>{detail}</Text>
      </View>
      {badge ? (
        <View>
          <Badge dot {...badge} />
        </View>
      ) : null}
    </>
  );
  if (!onPress) return <View style={box}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, badge?.label].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [box, pressed && { backgroundColor: color.surfaceRaised }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space6,
    minHeight: size.controlHXxl,
    paddingHorizontal: spacing.space6,
    paddingVertical: spacing.space4,
    borderWidth: stroke.strokeHairline,
    borderRadius: radius.radiusLg,
  },
  text: { flex: 1 },
  current: { borderWidth: stroke.strokeStrong },
});
