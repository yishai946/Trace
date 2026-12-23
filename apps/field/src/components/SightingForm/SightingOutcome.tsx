import { Button } from '../Button';
import { DetailLine } from '../HistoryDetails/DetailLine';
import { Notice } from '../Notice';
import { Screen } from '../Screen';
import type { SentSighting, SightingStatus } from './useSightingDraft';

type Outcome = Exclude<SightingStatus, 'idle' | 'sending' | 'save-failed'>;

const texts: Record<Outcome, string> = {
  sent: 'התצפית נשלחה למנהל ומופיעה במפה.',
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
      // A key of its own: react-native-web applies a reused button's new press handler only after paint, so "חזרה
      // למפה" must not reuse the disabled "שולח…" button.
      footer={<Button key="back" label="חזרה למפה" variant="primary" size="lg" block onPress={onDone} />}
    >
      <Notice
        tone={refused ? 'warn' : 'neutral'}
        icon={status === 'sent' ? 'check' : refused ? 'alert' : 'wifiOff'}
        live
      >
        {texts[status]}
      </Notice>
      <DetailLine label="מקור" value={source} first />
      <DetailLine label="מיקום" value={sent.place} />
      <DetailLine label="זמן התצפית" value={sent.clock} />
      {sent.description ? <DetailLine label="תיאור קצר" value={sent.description} /> : null}
    </Screen>
  );
}
