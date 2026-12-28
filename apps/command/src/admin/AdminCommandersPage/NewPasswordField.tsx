import { MIN_PASSWORD_LENGTH } from '@trace/schemas';
import { TextField } from '../../components/TextField';
import { isBlankPassword } from './passwordRules';

interface NewPasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isRequired?: boolean;
}

/** The password an admin types for a commander, shown in the clear because it is handed over by hand. */
export function NewPasswordField(props: NewPasswordFieldProps) {
  return (
    <TextField
      {...props}
      type="text"
      ltr
      maxLength={200}
      validationBehavior="aria"
      isInvalid={isBlankPassword(props.value)}
      errorMessage="סיסמה לא יכולה להיות רווחים בלבד."
      description={`לפחות ${MIN_PASSWORD_LENGTH} תווים. מוסרים למנהל המסע ידנית.`}
    />
  );
}
