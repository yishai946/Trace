import { isBlankPassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@trace/schemas';
import { useState } from 'react';
import { ApiRequestError } from '../../api';
import { useChangePassword } from '../../auth';
import { useSendOnce } from '../../hooks/useSendOnce';
import { Button } from '../Button';
import { TextField } from '../TextField';
import styles from './PasswordSection.module.css';

const TOO_SHORT = `הסיסמה החדשה חייבת להכיל לפחות ${MIN_PASSWORD_LENGTH} תווים.`;
const BLANK = 'הסיסמה החדשה לא יכולה להיות רווחים בלבד.';
const TOO_LONG = `הסיסמה החדשה יכולה להכיל עד ${MAX_PASSWORD_LENGTH} תווים.`;
const MISMATCH = 'שתי הסיסמאות החדשות אינן זהות.';

function failureMessage(error: unknown): string {
  if (error instanceof ApiRequestError && error.status === 0) return 'אין חיבור לשרת. הסיסמה לא הוחלפה.';
  if (error instanceof ApiRequestError && error.status === 400) return 'הסיסמה הנוכחית שגויה.';
  if (error instanceof ApiRequestError && error.status === 429) return 'יותר מדי ניסיונות. המתינו דקה ונסו שוב.';
  return 'הסיסמה לא הוחלפה. נסו שוב.';
}

const NEXT_PROBLEMS = { short: TOO_SHORT, long: TOO_LONG, blank: BLANK };

/** The signed-in user's own password: a button that opens a three-field form (no email reset exists). */
export function PasswordSection() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<keyof typeof NEXT_PROBLEMS | 'mismatch' | null>(null);
  const change = useChangePassword();
  const { sendOnce, isSending } = useSendOnce();

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setProblem(null);
    // A reset in flight would drop the callback that lets the next send through.
    if (!isSending()) change.reset();
  };

  const submit = () => {
    if (next.length < MIN_PASSWORD_LENGTH) return setProblem('short');
    if (isBlankPassword(next)) return setProblem('blank');
    if (next.length > MAX_PASSWORD_LENGTH) return setProblem('long');
    if (next !== again) return setProblem('mismatch');
    sendOnce((onSettled) =>
      change.mutate(
        { currentPassword: current, newPassword: next },
        {
          onSettled,
          onSuccess: () => {
            setCurrent('');
            setNext('');
            setAgain('');
            setOpen(false);
          },
        },
      ),
    );
  };

  if (!open) {
    return (
      <div className={styles.form}>
        <Button variant="secondary" onPress={() => setOpen(true)}>
          החלפת סיסמה
        </Button>
        {change.isSuccess && (
          <p className={styles.note} role="status">
            הסיסמה הוחלפה. ההפעלות האחרות נותקו.
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <TextField
        label="סיסמה נוכחית"
        type="password"
        autoComplete="current-password"
        ltr
        value={current}
        onChange={edit(setCurrent)}
      />
      <TextField
        label="סיסמה חדשה"
        type="password"
        autoComplete="new-password"
        ltr
        value={next}
        onChange={edit(setNext)}
        isInvalid={problem !== null && problem !== 'mismatch'}
        errorMessage={problem !== null && problem !== 'mismatch' ? NEXT_PROBLEMS[problem] : undefined}
      />
      <TextField
        label="הסיסמה החדשה שוב"
        type="password"
        autoComplete="new-password"
        ltr
        value={again}
        onChange={edit(setAgain)}
        isInvalid={problem === 'mismatch'}
        errorMessage={MISMATCH}
      />
      {change.isError && (
        <p className={styles.note} role="alert">
          {failureMessage(change.error)}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" variant="primary" isDisabled={change.isPending || current === '' || next === ''}>
          {change.isPending ? 'מחליף…' : 'החלפה'}
        </Button>
        <Button variant="secondary" onPress={() => setOpen(false)}>
          ביטול
        </Button>
      </div>
    </form>
  );
}
