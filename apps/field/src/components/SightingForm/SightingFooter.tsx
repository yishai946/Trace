import { useRouter } from 'expo-router';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { Button } from '../Button';
import { FieldError } from '../FieldError';
import type { SightingStatus } from './useSightingDraft';

/**
 * Under the form: the send button, why the last try could not be saved on the phone, and the way to the field report for
 * who found the missing person, which is an alert of its own (UC-F09) and not a sighting.
 */
export function SightingFooter({ status, onSubmit }: { status: SightingStatus; onSubmit: () => void }) {
  const router = useRouter();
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
      <Button
        label="מצאת את הנעדר? לדיווח שטח"
        variant="ghost"
        block
        onPress={() => openScreen(router, routes.report)}
      />
    </>
  );
}
