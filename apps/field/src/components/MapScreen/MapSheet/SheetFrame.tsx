import { radius, spacing } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../../theme';
import { pendingTokens } from '../../../theme/pending';

interface SheetFrameProps {
  /** Beside the map on a wide screen, at the full height; otherwise under it. */
  side: boolean;
  children: ReactNode;
}

export function SheetFrame({ side, children }: SheetFrameProps) {
  const { color, shadow } = useTheme().theme;
  return (
    <View
      testID="map-sheet"
      style={[
        styles.sheet,
        side ? styles.side : styles.bottom,
        { backgroundColor: color.surface, borderColor: color.border, boxShadow: shadow.shadowPanel },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.space4, padding: spacing.space6, borderWidth: 1, borderBottomWidth: 0 },
  bottom: { flexShrink: 1, borderTopStartRadius: radius.radiusXl, borderTopEndRadius: radius.radiusXl },
  side: { width: pendingTokens.mapSidePanelW, borderTopWidth: 0 },
});
