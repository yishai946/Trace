import { useState } from 'react';
import { useMission } from '../../mission/queries';
import { dial } from '../../phone';

/** Said when the phone's dialer did not open. */
export const DIAL_FAILED = 'לא ניתן לפתוח את החייגן. אפשר להתקשר ידנית למנהל.';

/** Calls the commander with the regular dialer (UC-F14, decision 79); `call` is null while there is no phone. */
export function useCallCommander() {
  const phone = useMission().data?.commander.phoneNumber ?? null;
  const [failed, setFailed] = useState(false);
  const call = phone === null ? null : () => void dial(phone).then((opened) => setFailed(!opened));
  return { call, failed };
}
