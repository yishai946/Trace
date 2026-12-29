import { NewPassword } from '@trace/schemas';
import { Form } from 'react-aria-components';
import { ApiRequestError } from '../../api';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { NewPasswordField } from './NewPasswordField';
import { useCreateCommanderForm } from './useCreateCommanderForm';
import styles from './AdminCommandersPage.module.css';

/** The reason a commander account was not created, in words for the admin. */
function failureText(error: unknown): string {
  if (error instanceof ApiRequestError && error.code === 'EMAIL_IN_USE') return 'כבר קיים חשבון עם האימייל הזה.';
  if (error instanceof ApiRequestError && error.code === 'NETWORK_ERROR') return 'אין חיבור לשרת. החשבון לא נוצר.';
  return 'החשבון לא נוצר. בדקו את הפרטים ונסו שוב.';
}

/** Name, email and the first password the admin hands over by hand; the password is shown once after the account exists (decision 123). */
export function CreateCommanderForm() {
  const { name, setName, email, changeEmail, emailInvalid, password, setPassword, created, create, submit } =
    useCreateCommanderForm();

  return (
    <Form className={styles.form} aria-label="חשבון מנהל מסע חדש" onSubmit={submit} validationBehavior="aria">
      <TextField label="שם" isRequired value={name} onChange={setName} />
      <TextField
        label="אימייל"
        type="email"
        ltr
        isRequired
        isInvalid={emailInvalid}
        errorMessage="כתובת אימייל לא תקינה."
        value={email}
        onChange={changeEmail}
      />
      <NewPasswordField label="סיסמה ראשונה" isRequired value={password} onChange={setPassword} />
      <Button
        type="submit"
        variant="primary"
        isDisabled={create.isPending || !name.trim() || !email.trim() || !NewPassword.safeParse(password).success}
      >
        {create.isPending ? 'יוצר…' : 'צור חשבון'}
      </Button>
      {create.isError && (
        <p className={styles.error} role="alert">
          {failureText(create.error)}
        </p>
      )}
      {created && (
        <p className={styles.done} role="status">
          החשבון של {created.name} נוצר. אימייל <bdi dir="ltr">{created.email}</bdi>, סיסמה{' '}
          <bdi dir="ltr">{created.password}</bdi>. הסיסמה מוצגת רק עכשיו.
        </p>
      )}
    </Form>
  );
}
