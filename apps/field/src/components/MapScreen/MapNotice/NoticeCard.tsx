import { radius, size, spacing, typography } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../theme';
import { Button } from '../../Button';
import { Icon, type IconName } from '../../Icon';

export interface NoticeCardProps {
  title: string;
  detail?: string;
  icon?: IconName;
  /** Something is wrong, rather than what to do next. */
  warning?: boolean;
  action?: { label: string; accessibilityLabel?: string; onPress: () => void } | null;
  /** Under the text, such as the progress along the route. */
  children?: ReactNode;
}

/** The one card at the top of the map: short, over the full width, clear of the buttons at the foot. */
export function NoticeCard({ title, detail, icon, warning = false, action, children }: NoticeCardProps) {
  const { color, shadow } = useTheme().theme;
  return (
    <View style={styles.top} pointerEvents="box-none">
      <View
        accessibilityLiveRegion="polite"
        testID="map-notice"
        style={[
          styles.card,
          {
            backgroundColor: color.surface,
            borderColor: warning ? color.warning : color.border,
            boxShadow: shadow.shadowPanel,
          },
        ]}
      >
        {icon ? <Icon name={icon} color={warning ? color.warning : color.ink} large /> : null}
        <View style={styles.text}>
          <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>{title}</Text>
          {detail ? <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>{detail}</Text> : null}
          {children}
        </View>
        {action ? <Button {...action} size="sm" /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, start: 0, end: 0, padding: spacing.space5 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space5,
    minHeight: size.controlHXl,
    paddingVertical: spacing.space4,
    paddingHorizontal: spacing.space5,
    borderRadius: radius.radiusLg,
    borderWidth: 1,
  },
  text: { flex: 1, gap: spacing.space1 },
});
