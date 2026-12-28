import { isBlankPassword, MIN_PASSWORD_LENGTH } from '@trace/schemas';
import { useState } from 'react';
import { ApiRequestError } from '../../api';
import { useChangePassword } from '../../auth';
import { Button } from '../Button';
import { TextField } from '../TextField';
import styles from './PasswordSection.module.css';

const TOO_SHORT = `הסיסמה החדשה חייבת להכיל לפחות ${MIN_PASSWORD_LENGTH} תווים.`;
const BLANK = 'הסיסמה החדשה לא יכולה להיות רווחים בלבד.';
const MISMATCH = 'שתי הסיסמאות החדשות אינן זהות.';

function failureMessage(error: unknown): string {
  if (error instanceof ApiRequestError && error.status === 0) return 'אין חיבור לשרת. הסיסמה לא הוחלפה.';
  if (error instanceof ApiRequestError && error.status === 400) return 'הסיסמה הנוכחית שגויה.';
  if (error instanceof ApiRequestError && error.status === 429) return 'יותר מדי ניסיונות. המתינו דקה ונסו שוב.';
  return 'הסיסמה לא הוחלפה. נסו שוב.';
}

/** The signed-in user's own password: a button that opens a three-field form (no email reset exists). */
export function PasswordSection() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<'short' | 'blank' | 'mismatch' | null>(null);
  const change = useChangePassword();

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setProblem(null);
    change.reset();
  };

  const submit = () => {
    if (change.isPending) return;
    if (next.length < MIN_PASSWORD_LENGTH) return setProblem('short');
    if (isBlankPassword(next)) return setProblem('blank');
    if (next !== again) return setProblem('mismatch');
    change.mutate(
      { currentPassword: current, newPassword: next },
      {
        onSuccess: () => {
          setCurrent('');
          setNext('');
          setAgain('');
          setOpen(false);
        },
      },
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
        isInvalid={problem === 'short' || problem === 'blank'}
        errorMessage={problem === 'blank' ? BLANK : TOO_SHORT}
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
