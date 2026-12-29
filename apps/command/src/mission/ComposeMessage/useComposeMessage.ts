import type { Message, Participant, SendMessageBody } from '@trace/schemas';
import { useEffect, useRef, useState } from 'react';
import {
  emptyForm,
  recipientsOf,
  targetRule,
  toSendBody,
  validate,
  type MessageForm,
  type MessageFormErrors,
} from '../messageForm';
import { useSendOnce } from '../../hooks/useSendOnce';

interface ComposeInput {
  participants: Participant[] | undefined;
  sendError: string | null;
  /** Undefined while sending is blocked. `onSent` runs after the server saved the message. */
  onSend?: (body: SendMessageBody, onSent: (message: Message) => void) => void;
  sending: boolean;
  participantsFailed: boolean;
  onSent?: (message: Message) => void;
}

/** The new-message form's state: what was typed, what is wrong with it, and sending it once. */
export function useComposeMessage({
  participants,
  sendError,
  onSend,
  sending,
  participantsFailed,
  onSent,
}: ComposeInput) {
  const [form, setForm] = useState<MessageForm>(emptyForm);
  const [errors, setErrors] = useState<MessageFormErrors>({});
  const [announcement, setAnnouncement] = useState('');
  // The send error the commander already reacted to by editing; a new attempt shows it again.
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  /** A critical message waits for the commander to confirm it. */
  const [confirming, setConfirming] = useState(false);
  const { sendOnce, release, isSending } = useSendOnce();

  // `onSend` reports only success: a send that failed is over once `sending` is.
  useEffect(() => {
    if (!sending) release();
  }, [sending, release]);

  const change = (patch: Partial<MessageForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setAnnouncement('');
    setDismissedError(sendError);
  };
  const count = recipientsOf(form, participants ?? []).length;
  // The case the API refuses with 409 NO_RECIPIENTS: a complete target nobody is in.
  const noRecipients = participants !== undefined && targetRule(form) !== null && count === 0;

  const blocked = !onSend || sending || participantsFailed || noRecipients;

  const submit = () => {
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const first = found.target ? '[data-target-field] input' : 'textarea';
      formRef.current?.querySelector<HTMLElement>(first)?.focus();
      return;
    }
    if (!onSend || noRecipients || isSending()) return;
    if (form.urgency === 'critical') setConfirming(true);
    else send();
  };

  const send = () => {
    setConfirming(false);
    if (!onSend || blocked) return;
    sendOnce((settled) => {
      setDismissedError(null);
      onSend(toSendBody(form), (message) => {
        settled();
        formRef.current?.querySelector<HTMLElement>('textarea')?.focus();
        setForm((current) => ({ ...current, body: '' }));
        setAnnouncement(
          message.recipients.length === 1
            ? 'ההודעה נשלחה למחפש אחד.'
            : `ההודעה נשלחה ל-${message.recipients.length} מחפשים.`,
        );
        onSent?.(message);
      });
    });
  };

  return {
    form,
    errors,
    setErrors,
    announcement,
    dismissedError,
    formRef,
    change,
    submit,
    confirming,
    send,
    cancelSend: () => setConfirming(false),
    count,
    noRecipients,
    blocked,
  };
}
