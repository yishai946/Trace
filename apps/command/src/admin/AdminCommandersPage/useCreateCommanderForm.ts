import { CreateCommanderBody } from '@trace/schemas';
import { useRef, useState, type FormEvent } from 'react';
import { useCreateCommander } from '../adminQueries';

/** The fields of the new-commander form, their checks and sending them. */
export function useCreateCommanderForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [created, setCreated] = useState<CreateCommanderBody | null>(null);
  const create = useCreateCommander();
  // `isPending` shows only after a render, which a double click can beat.
  const sending = useRef(false);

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
    if (sending.current) return;
    sending.current = true;
    create.mutate(body, {
      onSettled: () => {
        sending.current = false;
      },
      onSuccess: () => {
        setCreated(body);
        setName('');
        setEmail('');
        setPassword('');
      },
    });
  };

  return { name, setName, email, changeEmail, emailInvalid, password, setPassword, created, create, submit };
}
