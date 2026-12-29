import { Button } from '../Button';
import { FieldError } from '../FieldError';
import type { SightingStatus } from './useSightingDraft';

/** Under the form: the send button, and why the last try could not be saved on the phone. */
export function SightingFooter({ status, onSubmit }: { status: SightingStatus; onSubmit: () => void }) {
  const sending = status === 'sending';
  return (
    <>
      {status === 'save-failed' ? <FieldError message="לא ניתן לשמור את התצפית בטלפון. אפשר לנסות שוב." /> : null}
      <Button
        key="send"
        label={sending ? 'שולח…' : 'שלח תצפית למנהל'}
        variant="primary"
        size="xl"
        block
        disabled={sending}
        onPress={onSubmit}
      />
    </>
  );
}
