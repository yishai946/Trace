import { isBlankPassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@trace/schemas';
import { TextField } from '../../components/TextField';

interface NewPasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isRequired?: boolean;
}

/** The password an admin types for a commander, shown in the clear because it is handed over by hand. */
export function NewPasswordField(props: NewPasswordFieldProps) {
  const tooLong = props.value.length > MAX_PASSWORD_LENGTH;
  return (
    <TextField
      {...props}
      type="text"
      ltr
      validationBehavior="aria"
      isInvalid={tooLong || isBlankPassword(props.value)}
      errorMessage={
        tooLong ? `סיסמה יכולה להכיל עד ${MAX_PASSWORD_LENGTH} תווים.` : 'סיסמה לא יכולה להיות רווחים בלבד.'
      }
      description={`לפחות ${MIN_PASSWORD_LENGTH} תווים. מוסרים למנהל המסע ידנית.`}
    />
  );
}
