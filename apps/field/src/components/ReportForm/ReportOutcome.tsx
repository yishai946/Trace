import { typography } from '@trace/design';
import { REPORT_TYPE_LABELS, type ReportType } from '@trace/domain';
import { StyleSheet, Text } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Notice } from '../Notice';
import { Screen } from '../Screen';
import { SosButton } from '../SosButton';
import { SubmitOutcome } from '../SubmitOutcome';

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

export type Outcome = 'sent' | 'rejected' | 'invalid' | 'pending' | 'retrying' | 'located-pending' | 'located-retrying';

const PENDING = 'אין חיבור. הדיווח נשמר בטלפון ויישלח אוטומטית כשהחיבור יחזור.';
const RETRYING = 'השרת לא קיבל את הדיווח. הוא נשמר בטלפון וישלח שוב אוטומטית.';

/** The top bar's name and the headline, by what became of the report. */
const HEADINGS: Record<Outcome, { title: string; heading: string }> = {
  sent: { title: 'הדיווח נשלח', heading: 'המנהל קיבל את הדיווח' },
  pending: { title: 'הדיווח נשמר', heading: 'הדיווח ממתין בטלפון' },
  retrying: { title: 'הדיווח נשמר', heading: 'הדיווח ממתין בטלפון' },
  'located-pending': { title: 'הדיווח נשמר', heading: 'המנהל עדיין לא קיבל' },
  'located-retrying': { title: 'הדיווח נשמר', heading: 'הקבלה עוד לא אושרה' },
  rejected: { title: 'הדיווח לא נשלח', heading: 'המנהל לא קיבל את הדיווח' },
  invalid: { title: 'הדיווח לא נשלח', heading: 'המנהל לא קיבל את הדיווח' },
};

interface ReportOutcomeProps {
  outcome: Outcome;
  type: ReportType | null;
  /** When the report was written, as the searcher reads the time. */
  time: string;
  onDone: () => void;
  onAnother: () => void;
}

/** What the searcher sees when the report was sent, was not accepted, or a report waits on the phone; for "הנעדר אותר" the wait is a warning. */
export function ReportOutcome({ outcome, type, time, onDone, onAnother }: ReportOutcomeProps) {
  const { color } = useTheme().theme;
  const located = type === 'located';
  const sent = outcome === 'sent';
  const waiting = outcome === 'pending' || outcome === 'retrying';
  const refused = outcome === 'rejected' || outcome === 'invalid';
  const problem = {
    sent: null,
    rejected: located ? LOCATED_REJECTED : REJECTED,
    invalid: located ? LOCATED_INVALID : INVALID,
    pending: PENDING,
    retrying: RETRYING,
    'located-pending': LOCATED_NOT_SENT,
    'located-retrying': LOCATED_RETRYING,
  }[outcome];
  const label = type ? REPORT_TYPE_LABELS[type] : '';
  return (
    <Screen
      title={HEADINGS[outcome].title}
      action={<SosButton overForm />}
      footer={
        <>
          <Button key="back" label="חזרה למפה" variant="primary" size="xl" block onPress={onDone} />
          {/* After the activity ended the server takes no more reports. */}
          {outcome === 'rejected' ? null : <Button label="דיווח נוסף" size="xl" block onPress={onAnother} />}
        </>
      }
    >
      <SubmitOutcome
        tone={sent ? 'ok' : 'warn'}
        icon={sent ? 'check' : refused ? 'alert' : 'wifiOff'}
        heading={HEADINGS[outcome].heading}
      >
        {problem ? (
          <Notice tone={waiting ? 'neutral' : 'warn'} icon={refused ? 'alert' : 'wifiOff'} live>
            {problem}
          </Notice>
        ) : (
          <Text style={[typography.fieldBody, styles.text, { color: color.inkSecondary }]}>
            {`${label}, ${ltr(time)}. אפשר לערוך אותו בלשונית דיווחים.`}
          </Text>
        )}
      </SubmitOutcome>
    </Screen>
  );
}

const styles = StyleSheet.create({ text: { textAlign: 'center' } });
