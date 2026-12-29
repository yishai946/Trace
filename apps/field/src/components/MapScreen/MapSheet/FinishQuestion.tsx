import { spacing, typography } from '@trace/design';
import { useIsFocused } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useBackTo } from '../../../navigation/useBackTo';
import { useTheme } from '../../../theme';
import { Button } from '../../Button';
import { SheetError } from './SheetError';

interface FinishQuestionProps {
  /** Finishes the search (UC-F08). */
  onFinish: () => void;
  onCancel: () => void;
  /** The finish is on its way to the server: no second tap. */
  pending: boolean;
  error: string | null;
}

/**
 * "סיימת לחפש?" (UC-F08), in place of the whole sheet so both answers are always on the screen. The searcher cannot undo
 * it, so it says what finishing means: still assigned, not the end of the activity, the polygon not completed.
 */
export function FinishQuestion({ onFinish, onCancel, pending, error }: FinishQuestionProps) {
  // Android's "back" answers no, instead of leaving the app from the map.
  useBackTo(onCancel, useIsFocused());
  const { color } = useTheme().theme;
  return (
    <View accessibilityRole="alert" style={styles.question}>
      <Text accessibilityRole="header" style={[typography.fieldTitle, { color: color.ink }]}>
        סיימת לחפש?
      </Text>
      <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>
        תישאר משובץ לפוליגון עד החלטת המנהל. הפעילות שלך לא מסתיימת, והפוליגון לא יסומן כהושלם.
      </Text>
      <SheetError text={error} />
      <Button label="כן, סיימתי חיפוש" variant="primary" size="lg" block disabled={pending} onPress={onFinish} />
      <Button label="חזרה לחיפוש" size="lg" block disabled={pending} onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({ question: { gap: spacing.space5 } });
