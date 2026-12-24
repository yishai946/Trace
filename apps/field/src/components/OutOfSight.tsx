import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Takes its children off the screen and away from screen readers while `hidden`, but keeps them mounted: for a view
 * with a finger still on it, whose removal would leave the press unfinished on Android.
 */
export function OutOfSight({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return (
    <View
      // Not flattened away, so hiding it never moves the children to another native parent.
      collapsable={false}
      style={hidden ? styles.hidden : null}
      aria-hidden={hidden}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ hidden: { position: 'absolute', opacity: 0, pointerEvents: 'none' } });
