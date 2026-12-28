import { MIN_PASSWORD_LENGTH } from '@trace/schemas';
import { useState, type FormEvent } from 'react';
import { Form } from 'react-aria-components';
import { ApiRequestError } from '../../api';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { useResetCommanderPassword } from '../adminQueries';
import styles from './AdminCommandersPage.module.css';

function failureText(error: unknown): string {
  if (error instanceof ApiRequestError && error.status === 0) return 'אין חיבור לשרת. הסיסמה לא אופסה.';
  return 'הסיסמה לא אופסה. נסו שוב.';
}

/** A new password for a commander who forgot theirs, handed over by hand and shown once; the commander is signed out. */
export function ResetPasswordForm({
  commander,
  onClose,
}: {
  commander: { id: string; name: string };
  onClose: () => void;
}) {
  const [password, setPassword] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const reset = useResetCommanderPassword();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    reset.mutate(
      { id: commander.id, password },
      {
        onSuccess: () => {
          setDone(password);
          setPassword('');
        },
      },
    );
  };

  return (
    <Form className={styles.form} aria-label={`איפוס סיסמה ל${commander.name}`} onSubmit={submit}>
      <TextField
        label="סיסמה חדשה"
        type="text"
        ltr
        value={password}
        onChange={setPassword}
        description={`לפחות ${MIN_PASSWORD_LENGTH} תווים. מוסרים למנהל המסע ידנית.`}
      />
      <Button type="submit" variant="primary" isDisabled={reset.isPending || password.length < MIN_PASSWORD_LENGTH}>
        {reset.isPending ? 'מאפס…' : 'איפוס'}
      </Button>
      <Button onPress={onClose}>סגירה</Button>
      {reset.isError && (
        <p className={styles.error} role="alert">
          {failureText(reset.error)}
        </p>
      )}
      {done && (
        <p className={styles.done} role="status">
          הסיסמה של {commander.name} אופסה והוא נותק מכל המכשירים. סיסמה חדשה: <bdi dir="ltr">{done}</bdi>. היא מוצגת רק
          עכשיו.
        </p>
      )}
    </Form>
  );
}
