import { radius, spacing, stroke } from '@trace/design';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '../../../theme';
import { pendingTokens } from '../../../theme/pending';

interface SheetFrameProps {
  /** Beside the map on a wide screen, at the full height; otherwise under it. */
  side: boolean;
  /** The searcher's SOS is active: a red edge at the top. */
  urgent?: boolean;
  /** Above what scrolls: the handle. */
  top?: ReactNode;
  children: ReactNode;
}

/**
 * The sheet's box. It is as tall as what it says, up to the room the map leaves; only then, on a small phone with a
 * notice or a missing permission, what comes after the main action scrolls.
 */
export function SheetFrame({ side, urgent = false, top, children }: SheetFrameProps) {
  const { color, shadow } = useTheme().theme;
  return (
    <View
      testID="map-sheet"
      style={[
        styles.sheet,
        side ? styles.side : styles.bottom,
        { backgroundColor: color.surface, borderColor: color.border, boxShadow: shadow.shadowPanel },
        urgent && { borderTopWidth: stroke.strokeRing, borderTopColor: color.danger },
      ]}
    >
      {top}
      <ScrollView
        testID="map-sheet-scroll"
        persistentScrollbar
        style={styles.scroll}
        contentContainerStyle={styles.content}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.space4, padding: spacing.space6, borderWidth: 1, borderBottomWidth: 0 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: spacing.space4 },
  bottom: { flexShrink: 1, borderTopStartRadius: radius.radiusXl, borderTopEndRadius: radius.radiusXl },
  side: { width: pendingTokens.mapSidePanelW, borderTopWidth: 0 },
});
