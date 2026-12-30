import { ApiRequestError } from '../../api';

const NETWORK = 'אין חיבור לשרת. יש לבדוק את החיבור ולנסות שוב.';
const UNKNOWN_CODE = 'לא נמצא מסע עם הקוד הזה. יש לבדוק את הקוד ולנסות שוב.';
const TOO_MANY = 'יותר מדי קודים שגויים. יש להמתין דקה ולנסות שוב.';

export function previewErrorMessage(error: unknown): string {
  const code = error instanceof ApiRequestError ? error.code : null;
  if (code === 'NETWORK_ERROR') return NETWORK;
  if (code === 'NOT_FOUND') return UNKNOWN_CODE;
  if (code === 'TOO_MANY_JOIN_ATTEMPTS') return TOO_MANY;
  return 'לא ניתן לבדוק את הקוד. אפשר לנסות שוב.';
}

export function joinErrorMessage(error: unknown): string {
  const code = error instanceof ApiRequestError ? error.code : null;
  if (code === 'NETWORK_ERROR') return NETWORK;
  if (code === 'NOT_FOUND') return UNKNOWN_CODE;
  if (code === 'TOO_MANY_JOIN_ATTEMPTS') return TOO_MANY;
  if (code === 'MISSION_NOT_ACTIVE') return 'המסע אינו פעיל כרגע, ואי אפשר להצטרף אליו.';
  if (code === 'MISSION_FULL') return 'המסע מלא. יש לפנות למנהל המסע.';
  return 'ההצטרפות נכשלה. אפשר לנסות שוב.';
}
