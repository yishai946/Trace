import { CreateCommanderBody } from '@trace/schemas';
import { useState, type FormEvent } from 'react';
import { useSendOnce } from '../../hooks/useSendOnce';
import { useCreateCommander } from '../adminQueries';

/** The fields of the new-commander form, their checks and sending them. */
export function useCreateCommanderForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [created, setCreated] = useState<CreateCommanderBody | null>(null);
  const create = useCreateCommander();
  const { sendOnce } = useSendOnce();

  const changeEmail = (value: string) => {
    setEmail(value);
    setEmailInvalid(false);
    // Only an old error: resetting a request in flight would drop its answer, and the password shown once with it.
    if (create.isError) create.reset();
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = { name: name.trim(), email: email.trim(), password };
    if (!CreateCommanderBody.shape.email.safeParse(body.email).success) return setEmailInvalid(true);
    sendOnce((onSettled) =>
      create.mutate(body, {
        onSettled,
        onSuccess: () => {
          setCreated(body);
          setName('');
          setEmail('');
          setPassword('');
        },
      }),
    );
  };

  return { name, setName, email, changeEmail, emailInvalid, password, setPassword, created, create, submit };
}
