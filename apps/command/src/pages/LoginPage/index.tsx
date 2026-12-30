import { useState, type FormEvent } from 'react';
import { Form } from 'react-aria-components';
import styles from './LoginPage.module.css';
import { missingSignInFieldsMessage, signInErrorMessage, useSignIn } from '../../auth';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { focusField } from '../../hooks/focusField';
import { useOnline } from '../../hooks/useOnline';
import { useSendOnce } from '../../hooks/useSendOnce';
import { usePhoneLayout } from '../../hooks/usePhoneLayout';
import { TraceMark } from '../../components/TraceMark';
import { LoginError } from './LoginError';

/** Commander sign-in to TRACE Command (UC-C01, wireframes Cd01 and, on the phone, Cm01). */
export function LoginPage() {
  const signIn = useSignIn();
  const { sendOnce } = useSendOnce();
  const online = useOnline();
  const phone = usePhoneLayout();
  const size = phone ? 'lg' : 'md';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [missing, setMissing] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!online) return;
    const message = missingSignInFieldsMessage(email, password);
    setMissing(message);
    if (message) {
      focusField(event.currentTarget, `input[name="${email.trim() ? 'password' : 'email'}"]`);
      return;
    }
    sendOnce((onSettled) => signIn.mutate({ email: email.trim(), password }, { onSettled }));
  };

  const error = !online
    ? 'אין חיבור לאינטרנט. אפשר להיכנס כשהחיבור יחזור.'
    : (missing ?? (signIn.isError ? signInErrorMessage(signIn.error) : null));

  const form = (
    <>
      <h1 className={styles.title}>כניסת מנהל</h1>
      {/* aria validation: marking the fields invalid after a failed attempt must not block the next submit. */}
      <Form className={styles.form} onSubmit={submit} validationBehavior="aria">
        <TextField
          label="אימייל"
          type="email"
          name="email"
          autoComplete="username"
          ltr
          size={size}
          isRequired
          value={email}
          onChange={(value) => {
            setEmail(value);
            setMissing(null);
          }}
          isInvalid={signIn.isError || missing !== null}
          aria-describedby={error ? 'login-error' : undefined}
        />
        <TextField
          label="סיסמה"
          type="password"
          name="password"
          autoComplete="current-password"
          ltr
          size={size}
          isRequired
          value={password}
          onChange={(value) => {
            setPassword(value);
            setMissing(null);
          }}
          isInvalid={signIn.isError || missing !== null}
          aria-describedby={error ? 'login-error' : undefined}
        />
        {error && <LoginError message={error} phone={phone} />}
        <Button
          type="submit"
          variant="primary"
          size={size}
          className={styles.submit}
          isDisabled={!online || signIn.isPending}
        >
          {signIn.isPending ? 'נכנס…' : 'כניסה'}
        </Button>
        <p className={styles.forgot}>שכחתם סיסמה? מנהל הכוח יאפס אותה.</p>
      </Form>
    </>
  );

  if (phone) {
    return (
      <div className={styles.phoneScreen}>
        <div className={styles.hero}>
          <span className={styles.mark}>
            <TraceMark size={28} />
          </span>
          <div className={styles.heroProduct}>TRACE Command</div>
          <div className={styles.heroMeta}>ניהול מסע חיפוש והצלה</div>
        </div>
        <main className={styles.sheet} aria-label="כניסת מנהל">
          {form}
        </main>
      </div>
    );
  }

  return (
    <main className={styles.panel} aria-label="כניסת מנהל">
      <div className={styles.section}>
        <div className={styles.brand}>
          <TraceMark />
          <div>
            <div className={styles.product}>TRACE Command</div>
            <div className={styles.meta}>ניהול מסע חיפוש והצלה</div>
          </div>
        </div>
      </div>

      <div className={styles.section}>{form}</div>
    </main>
  );
}
