import { typography } from '@trace/design';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '../../../theme';

/** Why the last action failed, under its button; the searcher can press again. */
export function SheetError({ text }: { text: string | null }) {
  const { color } = useTheme().theme;
  if (!text) return null;
  return (
    <Text accessibilityRole="alert" style={[typography.fieldMeta, styles.center, { color: color.dangerInk }]}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({ center: { textAlign: 'center' } });
