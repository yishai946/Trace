import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import {
  canContinueAfterSignIn,
  INVALID_PHONE,
  sendCode,
  sendCodeErrorMessage,
  verifyCode,
  verifyErrorMessage,
} from '../../auth';
import { toE164 } from '../../auth/phone';
import { ApiRequestError } from '../../api';
import { useBackTo } from '../../navigation/useBackTo';
import { useSession } from '../../state/session';
import { CodeStep } from './CodeStep';
import { PhoneStep } from './PhoneStep';
import { useCountdown } from './useCountdown';

/** Fm01: the phone number, then the code from the SMS (UC-F01). `onSignedIn` runs once the session is saved. */
export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const signIn = useSession((s) => s.signIn);
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  /** E.164 of the number the code was sent to; set means the code step. */
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [countdown, startCountdown] = useCountdown();
  /** The code was right but the profile could not be loaded: the name screen must not be skipped (UC-F01). */
  const [profileFailed, setProfileFailed] = useState(false);
  const [checking, setChecking] = useState(false);

  const checkProfile = async () => {
    setChecking(true);
    setProfileFailed(false);
    const canContinue = await canContinueAfterSignIn();
    setChecking(false);
    if (canContinue) onSignedIn();
    else setProfileFailed(true);
  };

  const send = useMutation({ mutationFn: sendCode });
  const resend = useMutation({ mutationFn: sendCode });
  const verify = useMutation({
    mutationFn: (v: { phoneNumber: string; code: string }) => verifyCode(v.phoneNumber, v.code),
  });

  const submitPhone = () => {
    if (send.isPending) return;
    const e164 = toE164(phoneInput);
    if (!e164) {
      setPhoneError(INVALID_PHONE);
      return;
    }
    setPhoneError(null);
    send.mutate(e164, {
      onSuccess: () => {
        setCode('');
        setNotice(null);
        setPhoneNumber(e164);
      },
    });
  };

  const backToPhone = () => {
    setPhoneNumber(null);
    send.reset();
    resend.reset();
    verify.reset();
    setNotice(null);
    startCountdown(0);
  };
  // On the code step "back" returns to the phone number instead of leaving the app.
  useBackTo(backToPhone, phoneNumber !== null);

  if (phoneNumber === null) {
    return (
      <PhoneStep
        value={phoneInput}
        onChange={(value) => {
          setPhoneInput(value);
          setPhoneError(null);
        }}
        onSubmit={submitPhone}
        pending={send.isPending}
        error={phoneError ?? (send.isError ? sendCodeErrorMessage(send.error) : null)}
      />
    );
  }

  const onVerify = (value: string) => {
    if (verify.isPending) return;
    resend.reset();
    verify.mutate(
      { phoneNumber, code: value },
      {
        onSuccess: async ({ token }) => {
          await signIn(token);
          await checkProfile();
        },
        onError: () => setCode(''),
      },
    );
  };

  const onResend = () => {
    // Only the latest attempt's error is shown.
    verify.reset();
    resend.mutate(phoneNumber, {
      onSuccess: () => {
        setCode('');
        setNotice('נשלח קוד חדש');
        verify.reset();
      },
      onError: (error) => {
        if (error instanceof ApiRequestError && error.status === 429 && error.retryAfter)
          startCountdown(error.retryAfter);
      },
    });
  };

  const error = profileFailed
    ? 'הכניסה הצליחה, אבל טעינת הפרופיל נכשלה. יש לבדוק את החיבור ולנסות שוב.'
    : verify.isError
      ? verifyErrorMessage(verify.error)
      : resend.isError
        ? sendCodeErrorMessage(resend.error, countdown > 0)
        : null;

  return (
    <CodeStep
      phoneNumber={phoneNumber}
      code={code}
      onCodeChange={(value) => {
        setCode(value);
        setNotice(null);
      }}
      onVerify={onVerify}
      verifyPending={verify.isPending || checking}
      profileFailed={profileFailed}
      onRetryProfile={checkProfile}
      onResend={onResend}
      resendPending={resend.isPending}
      countdown={countdown}
      onChangeNumber={backToPhone}
      error={error}
      notice={notice}
    />
  );
}
