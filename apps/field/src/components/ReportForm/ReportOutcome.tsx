import type { ReportType } from '@trace/domain';
import { Button } from '../Button';
import { Notice } from '../Notice';
import { Screen } from '../Screen';

const LOCATED_NOT_SENT =
  'הדיווח "הנעדר אותר" לא הגיע למנהל. אין חיבור: הדיווח נשמר במכשיר ויישלח אוטומטית כשהחיבור יחזור. עד אז המנהל לא יודע עליו.';

const LOCATED_RETRYING =
  'השרת לא אישר את קבלת הדיווח "הנעדר אותר". הדיווח נשמר במכשיר וישלח שוב אוטומטית. עד שיאושר, ייתכן שהמנהל עדיין לא יודע עליו.';
const INVALID = 'הדיווח לא נשלח: השרת דחה אותו. אפשר לנסות לדווח שוב.';
const LOCATED_INVALID =
  'הדיווח "הנעדר אותר" לא נשלח: השרת דחה אותו. המנהל לא קיבל אותו, אפשר לנסות לדווח שוב או לעדכן אותו בדרך אחרת.';

const REJECTED = 'הדיווח לא התקבל: הפעילות הסתיימה או שהגישה שלך הוסרה. המנהל לא קיבל את הדיווח.';
const LOCATED_REJECTED =
  'הדיווח "הנעדר אותר" לא התקבל: הפעילות הסתיימה או שהגישה שלך הוסרה. המנהל לא קיבל את הדיווח, ויש לעדכן אותו בדרך אחרת.';

interface ReportOutcomeProps {
  outcome: 'sent' | 'rejected' | 'invalid' | 'pending' | 'retrying' | 'located-pending' | 'located-retrying';
  type: ReportType | null;
  onDone: () => void;
}

const SENT = 'הדיווח נשלח והתקבל אצל המנהל.';
const PENDING = 'אין חיבור. הדיווח נשמר בטלפון ויישלח אוטומטית כשהחיבור יחזור.';
const RETRYING = 'השרת לא קיבל את הדיווח. הוא נשמר בטלפון וישלח שוב אוטומטית.';

/** What the searcher sees when the report was sent, was not accepted, or a report waits on the phone; for "הנעדר אותר" the wait is a warning. */
export function ReportOutcome({ outcome, type, onDone }: ReportOutcomeProps) {
  const located = type === 'located';
  const rejected = outcome === 'rejected' || outcome === 'invalid';
  const sent = outcome === 'sent';
  const waiting = outcome === 'pending' || outcome === 'retrying';
  const text = {
    sent: SENT,
    rejected: located ? LOCATED_REJECTED : REJECTED,
    invalid: located ? LOCATED_INVALID : INVALID,
    pending: PENDING,
    retrying: RETRYING,
    'located-pending': LOCATED_NOT_SENT,
    'located-retrying': LOCATED_RETRYING,
  }[outcome];
  return (
    <Screen
      title="דיווח חדש"
      footer={<Button key="back" label="חזרה למפה" variant="primary" size="lg" block onPress={onDone} />}
    >
      <Notice tone={sent || waiting ? 'neutral' : 'warn'} icon={sent ? 'check' : rejected ? 'alert' : 'wifiOff'} live>
        {text}
      </Notice>
    </Screen>
  );
}
