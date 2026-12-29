import { size, spacing, typography } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../Icon';

export interface ChecklistRowProps {
  label: string;
  done: boolean;
  /** The icon of an item still open; a warning triangle for one that keeps the search closed. */
  openIcon?: IconName;
  /** A quiet word after the label, such as "רשות". */
  note?: string;
  /** What the searcher can do about an open item. */
  action?: ReactNode;
  /** Under the row, such as the progress of a download. */
  children?: ReactNode;
}

/** One line of "מוכן לצאת?": whether it is done, what it is, and the button that gets it done. */
export function ChecklistRow({ label, done, openIcon = 'alert', note, action, children }: ChecklistRowProps) {
  const { color } = useTheme().theme;
  const ink = done ? color.success : openIcon === 'alert' ? color.warning : color.inkMuted;
  return (
    <View role="listitem" style={[styles.item, { borderTopColor: color.borderSubtle }]}>
      <View style={styles.row}>
        {/* The icon alone says done or open: a screen reader needs it in words. */}
        <View accessible role="img" accessibilityLabel={done ? 'בוצע' : 'חסר'}>
          <Icon name={done ? 'check' : openIcon} color={ink} size={size.iconLg} />
        </View>
        <Text style={[typography.body, styles.label, { color: done ? color.inkSecondary : color.ink }]}>
          {label}
          {note ? <Text style={[typography.caption, { color: color.inkMuted }]}>{`  ${note}`}</Text> : null}
        </Text>
        {done ? null : action}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { gap: spacing.space2, borderTopWidth: 1, paddingVertical: spacing.space1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4, minHeight: size.touchTarget },
  label: { flex: 1 },
});
