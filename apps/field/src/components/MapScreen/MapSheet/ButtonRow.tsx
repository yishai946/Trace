import { spacing } from '@trace/design';
import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/** Buttons of the same weight side by side, each as wide as the others. */
export function ButtonRow({ children }: { children: ReactNode }) {
  return (
    <View style={styles.row}>
      {Children.map(children, (child) => (
        <View style={styles.cell}>{child}</View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.space4 },
  cell: { flex: 1 },
});
