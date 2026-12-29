import { radius, size, spacing, stroke, typography } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../theme';
import { Button } from '../../Button';
import { Icon, type IconName } from '../../Icon';

export interface NoticeCardProps {
  title: string;
  detail?: string;
  icon?: IconName;
  /** `warning`: something is wrong, rather than what to do next. `danger`: only the searcher's own SOS. */
  tone?: 'neutral' | 'warning' | 'danger';
  action?: { label: string; accessibilityLabel?: string; onPress: () => void } | null;
  /** Under the text, such as the progress along the route. */
  children?: ReactNode;
}

/** The one card at the top of the map: short, over the full width, clear of the buttons at the foot. */
export function NoticeCard({ title, detail, icon, tone = 'neutral', action, children }: NoticeCardProps) {
  const { color, shadow } = useTheme().theme;
  const look = {
    neutral: { ink: color.ink, border: color.border, fill: color.surface },
    warning: { ink: color.warning, border: color.warning, fill: color.surface },
    danger: { ink: color.dangerInk, border: color.danger, fill: color.dangerSurface },
  }[tone];
  const urgent = tone === 'danger';
  return (
    <View style={styles.top} pointerEvents="box-none">
      <View
        accessibilityRole={urgent ? 'alert' : undefined}
        accessibilityLiveRegion={urgent ? 'assertive' : 'polite'}
        testID="map-notice"
        style={[
          styles.card,
          {
            backgroundColor: look.fill,
            borderColor: look.border,
            borderWidth: tone === 'danger' ? stroke.strokeRing : stroke.strokeHairline,
            boxShadow: shadow.shadowPanel,
          },
        ]}
      >
        {icon ? <Icon name={icon} color={look.ink} large /> : null}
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
  },
  text: { flex: 1, gap: spacing.space1 },
});
