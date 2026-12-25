import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme';
import { pendingTokens } from '../../theme/pending';

/** A phone-wide column in the middle of a wider space, for a screen that was not drawn for a tablet's width. */
export function PhoneColumn({ children }: { children: ReactNode }) {
  const { color } = useTheme().theme;
  return (
    <View style={[styles.sides, { backgroundColor: color.surfaceSunken }]}>
      <View testID="phone-column" style={styles.column}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sides: { flex: 1, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: pendingTokens.phoneColumnMaxW },
});
