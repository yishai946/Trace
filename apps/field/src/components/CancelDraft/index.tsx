import { radius, spacing, typography } from '@trace/design';
import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { Button } from '../Button';

export interface CancelDraftProps {
  /** Something was typed or attached: leaving would lose it, so the searcher is asked first. */
  dirty: boolean;
  disabled?: boolean;
  /** The words of the question, when what is thrown away is not a new draft. */
  texts?: { title: string; body: string; confirm: string };
  onCancel: () => void;
}

const DRAFT_TEXTS = {
  title: 'לבטל ולמחוק את מה שנכתב?',
  body: 'מה שהוזן עד עכשיו לא יישמר ולא יישלח.',
  confirm: 'בטל ומחק',
};

/** The "ביטול" of a form: leaves at once when it is empty, otherwise asks before the draft is thrown away. */
export function CancelDraft({ dirty, disabled = false, texts = DRAFT_TEXTS, onCancel }: CancelDraftProps) {
  const { color } = useTheme().theme;
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button
        label="ביטול"
        icon="close"
        variant="ghost"
        disabled={disabled}
        onPress={() => (dirty ? setAsking(true) : onCancel())}
      />
      {asking ? (
        <Modal visible animationType="fade" onRequestClose={() => setAsking(false)} accessibilityViewIsModal>
          <SafeAreaView style={[styles.fill, { backgroundColor: color.surface }]}>
            <View
              accessibilityRole="alert"
              style={[styles.confirm, { borderColor: color.border, backgroundColor: color.surfaceRaised }]}
            >
              <Text style={[typography.title, { color: color.ink }]}>{texts.title}</Text>
              <Text style={[typography.body, { color: color.inkSecondary }]}>{texts.body}</Text>
              <Button label="המשך לערוך" variant="primary" size="lg" block onPress={() => setAsking(false)} />
              <Button label={texts.confirm} size="lg" block onPress={onCancel} />
            </View>
          </SafeAreaView>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'center', padding: spacing.space6 },
  confirm: { gap: spacing.space4, padding: spacing.space5, borderWidth: 1, borderRadius: radius.radiusMd },
});
