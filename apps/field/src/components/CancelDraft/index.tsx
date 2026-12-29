import { radius, spacing, typography } from '@trace/design';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { useLeaveGuard } from '../../navigation/useLeaveGuard';
import { useSession } from '../../state/session';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { ActiveSosBar } from '../ActiveSosBar';
import { FullScreenDialog } from '../FullScreenDialog';
import { Button } from '../Button';

export interface CancelDraftProps {
  /** Something was entered or attached: leaving would lose it, so the searcher is asked first. */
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

/**
 * The "ביטול" of a form: leaves at once when it is empty, otherwise asks before the draft is thrown away. "Back" and a
 * swipe ask the same, and do nothing while the form is disabled (being sent). Nothing is held once the searcher's
 * participation ended: the app then takes them away from the form.
 */
export function CancelDraft({ dirty, disabled = false, texts = DRAFT_TEXTS, onCancel }: CancelDraftProps) {
  const { color } = useTheme().theme;
  const over = useSession((s) => s.assignmentNotice?.kind === 'ended' || s.participation?.status === 'ended');
  // The way out that waits for the answer: "ביטול" itself, or the "back" that was held.
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const release = useLeaveGuard((dirty || disabled) && !over, (goOn) => {
    if (!disabled) setLeave(() => goOn);
  });
  const stay = () => setLeave(null);
  const undelivered = useUndeliveredSos((s) => s.failure !== null);
  return (
    <>
      <Button
        label="ביטול"
        icon="close"
        variant="ghost"
        disabled={disabled}
        onPress={() => (dirty && !over ? setLeave(() => onCancel) : onCancel())}
      />
      {leave && !over ? (
        <FullScreenDialog onRequestClose={stay} accessibilityViewIsModal>
          <SafeAreaView style={[styles.fill, { backgroundColor: color.surface }]}>
            <View style={styles.middle}>
              <View
                accessibilityRole="alert"
                style={[styles.confirm, { borderColor: color.border, backgroundColor: color.surfaceRaised }]}
              >
                <Text style={[typography.title, { color: color.ink }]}>{texts.title}</Text>
                <Text style={[typography.body, { color: color.inkSecondary }]}>{texts.body}</Text>
                <Button label="המשך לערוך" variant="primary" size="lg" block onPress={stay} />
                <Button
                  label={texts.confirm}
                  size="lg"
                  block
                  onPress={() => {
                    release();
                    leave();
                  }}
                />
              </View>
            </View>
            {/* The dialog covers the bar about an SOS that was not delivered, so it says it itself (#1222). */}
            {undelivered ? <ActiveSosBar onOpen={stay} /> : null}
          </SafeAreaView>
        </FullScreenDialog>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  middle: { flex: 1, justifyContent: 'center', padding: spacing.space6 },
  confirm: { gap: spacing.space4, padding: spacing.space5, borderWidth: 1, borderRadius: radius.radiusMd },
});
