import { AuthLayout } from '../AuthLayout';
import { Button } from '../Button';
import { TextField } from '../TextField';

export interface PhoneStepProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  pending: boolean;
  error: string | null;
}

/** Fm01, step 1: the phone number the code is sent to. */
export function PhoneStep({ value, onChange, onSubmit, pending, error }: PhoneStepProps) {
  return (
    <AuthLayout
      heading="מה מספר הטלפון שלך?"
      lead="נשלח אליך קוד ב־SMS. אחרי הכניסה לא תצטרך להתחבר שוב."
      step={{ number: 1, name: 'טלפון' }}
      footer={
        <Button
          label={pending ? 'שולח…' : 'שליחת קוד'}
          variant="primary"
          size="xl"
          block
          disabled={!value.trim() || pending}
          onPress={onSubmit}
        />
      }
    >
      <TextField
        label="מספר טלפון"
        big
        ltr
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        autoFocus
        value={value}
        onChangeText={onChange}
        error={error}
        onSubmitEditing={onSubmit}
      />
    </AuthLayout>
  );
}
