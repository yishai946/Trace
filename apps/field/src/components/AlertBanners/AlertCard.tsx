import { spacing, typography } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import type { IconName } from '../Icon';
import { Notice } from '../Notice';

export interface Card {
  key: string;
  icon: IconName;
  text: string;
  /** Cuts a longer text; only where the full text is shown elsewhere. */
  lines?: number;
  actions: ReactNode;
}

/** The one card that floats over the mission screens, with a word on how many more wait behind it. */
export function AlertCard({ card, more }: { card: Card; more: number }) {
  const { color } = useTheme().theme;
  return (
    <Notice
      tone="warn"
      live
      icon={card.icon}
      lines={card.lines}
      actions={
        <View style={styles.actions}>
          {card.actions}
          {more > 0 ? (
            <Text style={[typography.fieldMeta, styles.more, { color: color.inkSecondary }]}>
              {more === 1 ? 'ועוד התראה אחת' : `ועוד ${more} התראות`}
            </Text>
          ) : null}
        </View>
      }
    >
      {card.text}
    </Notice>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  // At the end of the row, away from the buttons.
  more: { marginStart: 'auto' },
});
