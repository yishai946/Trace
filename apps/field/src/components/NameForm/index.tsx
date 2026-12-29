import { SEARCHER_NAME_MAX, SearcherName } from '@trace/schemas';
import { useState } from 'react';
import { ApiRequestError } from '../../api';
import { saveNameErrorMessage, useSaveName } from '../../auth';
import { useSession } from '../../state/session';
import { AuthLayout } from '../AuthLayout';
import { Button } from '../Button';
import { TextField } from '../TextField';

export interface NameFormProps {
  /** The name was saved. */
  onSaved: () => void;
  /** The session expired while saving; the searcher is signed out. */
  onSignedOut: () => void;
}

/** UC-F01: the searcher's name, asked on first sign-in only. */
export function NameForm({ onSaved, onSignedOut }: NameFormProps) {
  const signOut = useSession((s) => s.signOut);
  const save = useSaveName();
  const [name, setName] = useState('');
  const [clientError, setClientError] = useState<string | null>(null);

  const expired = save.error instanceof ApiRequestError && save.error.status === 401;

  const submit = () => {
    if (save.isPending) return;
    const parsed = SearcherName.safeParse(name);
    if (!parsed.success) {
      setClientError(name.trim() === '' ? 'יש להזין שם.' : 'השם לא תקין.');
      return;
    }
    setClientError(null);
    save.mutate(parsed.data, {
      onSuccess: onSaved,
      onError: (error) => {
        if (error instanceof ApiRequestError && error.status === 401) void signOut().then(onSignedOut);
      },
    });
  };

  return (
    <AuthLayout
      heading="איך קוראים לך?"
      lead="פעם אחת בלבד. כך מנהל המסע יזהה אותך."
      footer={
        <Button
          label={save.isPending ? 'שומר…' : 'שמור והמשך'}
          variant="primary"
          size="xl"
          block
          disabled={save.isPending}
          onPress={submit}
        />
      }
    >
      <TextField
        label="שם מלא"
        big
        autoComplete="name"
        textContentType="name"
        autoFocus
        maxLength={SEARCHER_NAME_MAX}
        value={name}
        onChangeText={(value) => {
          setName(value);
          setClientError(null);
        }}
        error={clientError ?? (save.isError && !expired ? saveNameErrorMessage(save.error) : null)}
        onSubmitEditing={submit}
      />
    </AuthLayout>
  );
}
