import { radius, size, spacing, stroke, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../Icon';

export interface MenuRowProps {
  icon: IconName;
  title: string;
  /** What is behind the row, or its state. */
  detail: string;
  /** Without it the row only tells a state. */
  onPress?: () => void;
}

/** A large row of "עוד": an icon, a name and one quiet line under it. */
export function MenuRow({ icon, title, detail, onPress }: MenuRowProps) {
  const { color } = useTheme().theme;
  const box = [styles.row, { backgroundColor: color.surfaceSunken, borderColor: color.border }];
  const content = (
    <>
      <Icon name={icon} color={color.ink} size={size.iconXl} />
      <View style={styles.text}>
        <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>{title}</Text>
        <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>{detail}</Text>
      </View>
    </>
  );
  if (!onPress) return <View style={box}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}`}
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
});
