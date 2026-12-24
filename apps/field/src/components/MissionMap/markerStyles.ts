import { radius, spacing } from '@trace/design';
import { StyleSheet } from 'react-native';

export const markerStyles = StyleSheet.create({
  symbol: { alignItems: 'center', gap: spacing.space1 },
  labelAbove: { flexDirection: 'column-reverse' },
  report: { alignItems: 'center', gap: spacing.space1, borderRadius: radius.radiusSm },
  // A marker is measured before its text is laid out: without a fixed shrink the end of a label (the time) is cut.
  tag: { paddingHorizontal: spacing.space2, borderRadius: radius.radiusSm, overflow: 'hidden', flexShrink: 0 },
});
