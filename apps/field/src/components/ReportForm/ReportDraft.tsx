import { REPORT_TEXT_MAX } from '@trace/schemas';
import { isolate } from '../../i18n/rtl';
import { Button } from '../Button';
import { CancelDraft } from '../CancelDraft';
import { Notice } from '../Notice';
import { ReportLocation } from '../ReportLocation';
import { ReportPhoto } from '../ReportPhoto';
import { ReportTypePicker } from '../ReportTypePicker';
import { Screen } from '../Screen';
import { SosButton } from '../SosButton';
import { TextField } from '../TextField';
import { ReportOutcome } from './ReportOutcome';
import { useReportDraft } from './useReportDraft';

export interface ReportFormProps {
  missionId: string;
  /** The searcher's polygon, shown with the location; null for an Available searcher. */
  polygonName: string | null;
  onCancel: () => void;
  /** The report was sent, kept on the phone to be sent, or the searcher left the screen that says it was not accepted. */
  onDone: () => void;
}

/**
 * Fm08, a new field report (UC-F09): category, details, an optional photo and the position the phone attaches. The
 * report is first kept on the phone and then sent, so without a connection it waits and goes out by itself. A
 * "הנעדר אותר" report that waits gets a prominent warning: the commander has not heard of it.
 */
export function ReportDraft({
  missionId,
  polygonName,
  onCancel,
  onDone,
  onAnother,
}: ReportFormProps & { onAnother: () => void }) {
  const { fix, type, setType, text, setText, photo, setPhoto, errors, phase, saveError, sentAt, submit } =
    useReportDraft(missionId);
  const leading = (
    <CancelDraft dirty={Boolean(type || text.trim() || photo)} onCancel={onCancel} disabled={phase === 'sending'} />
  );

  if (phase !== 'editing' && phase !== 'sending') {
    return <ReportOutcome outcome={phase} type={type} time={sentAt} onDone={onDone} onAnother={onAnother} />;
  }

  return (
    <Screen
      form
      title="דיווח שטח"
      subtitle={polygonName ? `${isolate(polygonName)}, המיקום והשעה מצורפים` : 'המיקום והשעה מצורפים'}
      leading={leading}
      action={<SosButton overForm />}
      footer={
        // A key of its own: react-native-web applies a reused button's new press handler only after paint, so "חזרה
        // למפה" must not reuse the disabled "שולח…" button.
        <Button
          key="send"
          label={phase === 'sending' ? 'שולח…' : 'שלח דיווח'}
          variant="primary"
          size="xl"
          block
          icon="send"
          disabled={phase === 'sending' || fix.state !== 'ready'}
          onPress={() => void submit()}
        />
      }
    >
      <ReportTypePicker value={type} onChange={setType} error={errors.type} />
      <ReportPhoto photo={photo} onChange={setPhoto} disabled={phase === 'sending'} />
      <TextField
        label="מה ראית?"
        multiline
        numberOfLines={3}
        maxLength={REPORT_TEXT_MAX}
        value={text}
        onChangeText={setText}
        error={errors.text}
        editable={phase !== 'sending'}
      />
      <ReportLocation state={fix.state} fix={fix.fix} reason={fix.reason} onRetry={fix.retry} />
      {saveError ? (
        <Notice tone="warn" icon="alert" live>
          {saveError}
        </Notice>
      ) : null}
    </Screen>
  );
}
