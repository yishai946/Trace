import { typography } from '@trace/design';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { FieldError } from '../FieldError';
import type { SightingStatus } from './useSightingDraft';

/** Under the form: the send button, and why the last try could not be saved on the phone. */
export function SightingFooter({ status, onSubmit }: { status: SightingStatus; onSubmit: () => void }) {
  const { color } = useTheme().theme;
  const sending = status === 'sending';
  return (
    <>
      {status === 'save-failed' ? <FieldError message="לא ניתן לשמור את התצפית בטלפון. אפשר לנסות שוב." /> : null}
      <Button
        key="send"
        label={sending ? 'שולח…' : 'שלח תצפית'}
        variant="primary"
        size="lg"
        block
        icon="send"
        disabled={sending}
        onPress={onSubmit}
      />
      <Text style={[typography.caption, styles.caption, { color: color.inkMuted }]}>
        התצפית תופיע מיד במפה של המנהל
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  caption: { textAlign: 'center' },
});
