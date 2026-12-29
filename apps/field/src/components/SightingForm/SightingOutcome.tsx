import { Button } from '../Button';
import { DetailLine } from '../HistoryDetails/DetailLine';
import { Notice } from '../Notice';
import { Screen } from '../Screen';
import { SosButton } from '../SosButton';
import { SubmitOutcome } from '../SubmitOutcome';
import type { SentSighting, SightingStatus } from './useSightingDraft';

type Outcome = Exclude<SightingStatus, 'idle' | 'sending' | 'save-failed'>;

const headings: Record<Outcome, string> = {
  sent: 'התצפית נשלחה למנהל ומופיעה במפה.',
  pending: 'התצפית ממתינה בטלפון',
  retrying: 'התצפית ממתינה בטלפון',
  rejected: 'התצפית לא נשלחה',
  invalid: 'התצפית לא נשלחה',
};

const texts: Record<Exclude<Outcome, 'sent'>, string> = {
  pending: 'אין חיבור. התצפית נשמרה בטלפון ותישלח אוטומטית כשהחיבור יחזור.',
  retrying: 'השרת לא קיבל את התצפית. היא נשמרה בטלפון ותישלח שוב אוטומטית.',
  rejected: 'התצפית לא נשלחה: המסע הסתיים או שהפעילות שלך בו הסתיימה.',
  invalid: 'התצפית לא נשלחה: השרת דחה אותה. אפשר לנסות לדווח שוב.',
};

interface SightingOutcomeProps {
  title: string;
  status: Outcome;
  sent: SentSighting;
  /** The source as the form names it. */
  source: string;
  onDone: () => void;
}

/** What became of the sighting, over what was in it: nothing here can be edited. */
export function SightingOutcome({ title, status, sent, source, onDone }: SightingOutcomeProps) {
  const refused = status === 'rejected' || status === 'invalid';
  return (
    <Screen
      title={title}
      action={<SosButton />}
      // A key of its own: react-native-web applies a reused button's new press handler only after paint, so "חזרה
      // למפה" must not reuse the disabled "שולח…" button.
      footer={<Button key="back" label="חזרה למפה" variant="primary" size="xl" block onPress={onDone} />}
    >
      <SubmitOutcome
        tone={status === 'sent' ? 'ok' : 'warn'}
        icon={status === 'sent' ? 'check' : refused ? 'alert' : 'wifiOff'}
        heading={headings[status]}
      >
        {status === 'sent' ? null : (
          <Notice tone={refused ? 'warn' : 'neutral'} icon={refused ? 'alert' : 'wifiOff'} live>
            {texts[status]}
          </Notice>
        )}
      </SubmitOutcome>
      <DetailLine label="מקור" value={source} first />
      <DetailLine label="מיקום" value={sent.place} />
      <DetailLine label="זמן התצפית" value={sent.clock} />
      {sent.description ? <DetailLine label="תיאור קצר" value={sent.description} /> : null}
    </Screen>
  );
}
