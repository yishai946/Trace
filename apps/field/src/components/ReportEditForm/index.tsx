import { REPORT_TEXT_MAX, UpdateReportBody, type Report } from '@trace/schemas';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ApiRequestError } from '../../api';
import { useUpdateReport } from '../../reports/useUpdateReport';
import { Button } from '../Button';
import { CancelDraft } from '../CancelDraft';
import { Notice } from '../Notice';
import { ReportTypePicker } from '../ReportTypePicker';
import { Screen } from '../Screen';
import { SosButton } from '../SosButton';
import { TextField } from '../TextField';

export interface ReportEditFormProps {
  report: Pick<Report, 'id' | 'type' | 'text'>;
  onCancel: () => void;
  /** The change was saved. */
  onDone: () => void;
}

/** Why a save failed, in words for the searcher (shared with the route that cannot find the report). */
export const EDIT_MESSAGES = {
  offline: 'אין חיבור: השינויים לא נשמרו. אפשר לנסות שוב כשיש חיבור.',
  ended: 'הפעילות הסתיימה: אי אפשר לערוך את הדיווח.',
  notOwner: 'אפשר לערוך רק דיווח שנשלח מהחשבון שלך.',
  gone: 'הדיווח כבר לא קיים.',
  other: 'לא ניתן לשמור את השינויים. אפשר לנסות שוב.',
} as const;

const DISCARD_TEXTS = { title: 'לבטל את השינויים?', body: 'הדיווח יישאר כפי שנשלח.', confirm: 'בטל שינויים' };

function failureMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) return EDIT_MESSAGES.other;
  if (error.code === 'NETWORK_ERROR') return EDIT_MESSAGES.offline;
  if (error.code === 'MISSION_ENDED') return EDIT_MESSAGES.ended;
  if (error.code === 'FORBIDDEN') return EDIT_MESSAGES.notOwner;
  if (error.code === 'NOT_FOUND') return EDIT_MESSAGES.gone;
  return EDIT_MESSAGES.other;
}

/**
 * The report's author edits its category and text (UC-C11, decision 88). The place and the photo stay as they were, and
 * only what changed is sent. Saving needs a connection; a failure keeps what was typed so it can be tried again.
 */
export function ReportEditForm({ report, onCancel, onDone }: ReportEditFormProps) {
  const update = useUpdateReport();
  // Changes are measured from what the form opened with, not from a later refresh of the report.
  const [opened] = useState(report);
  const [type, setType] = useState(report.type);
  const [text, setText] = useState(report.text);
  const [textError, setTextError] = useState<string | null>(null);

  // Closing waits for the next render, so the "discard changes?" guard is already lifted.
  const [saved, setSaved] = useState(false);
  const finish = useEffectEvent(onDone);
  useEffect(() => {
    if (saved) finish();
  }, [saved]);

  const trimmed = text.trim();
  const changed = type !== opened.type || trimmed !== opened.text;
  const saving = update.isPending;
  // State updates are not instant, so a second press in the same moment is stopped here.
  const sending = useRef(false);

  function save() {
    if (sending.current || !changed) return;
    if (!trimmed) {
      setTextError('יש לתאר מה נצפה.');
      return;
    }
    setTextError(null);
    const body = {
      ...(type !== opened.type && { type }),
      ...(trimmed !== opened.text && { text: trimmed }),
    };
    if (!UpdateReportBody.safeParse(body).success) {
      setTextError('הדיווח לא תקין.');
      return;
    }
    sending.current = true;
    // After a success the form closes, so only a failure lets it send again.
    update.mutate(
      { reportId: report.id, body },
      { onSuccess: () => setSaved(true), onError: () => (sending.current = false) },
    );
  }

  return (
    <Screen
      form
      title="עריכת דיווח"
      action={<SosButton overForm />}
      leading={
        <CancelDraft dirty={changed && !saved} disabled={saving && !saved} texts={DISCARD_TEXTS} onCancel={onCancel} />
      }
      footer={
        <Button
          label={saving ? 'שומר…' : 'שמור שינויים'}
          variant="primary"
          size="lg"
          block
          icon="check"
          disabled={saving || !changed}
          onPress={save}
        />
      }
    >
      <ReportTypePicker value={type} onChange={setType} />
      <TextField
        label="מה ראית?"
        multiline
        tall
        numberOfLines={4}
        maxLength={REPORT_TEXT_MAX}
        value={text}
        onChangeText={(next) => {
          setText(next);
          if (textError && next.trim()) setTextError(null);
        }}
        error={textError}
        editable={!saving}
      />
      <Notice icon="lock">המיקום והתמונה לא ניתנים לשינוי. השינוי נשמר רק כשיש חיבור.</Notice>
      {update.isError ? (
        <Notice tone="warn" icon="alert" live>
          {failureMessage(update.error)}
        </Notice>
      ) : null}
    </Screen>
  );
}
