import { z } from 'zod';
import { ApiRequestError } from '../../api';

const InField = z.object({ searchers: z.array(z.object({ callsign: z.number(), name: z.string() })) });

/** "אי אפשר לסיים": the searchers who have not ended their activity yet (#391). */
function inFieldMessage(details: unknown): string {
  const parsed = InField.safeParse(details);
  const who = parsed.success ? parsed.data.searchers.map((s) => `${s.name} (${s.callsign})`).join(', ') : '';
  return `אי אפשר לסיים את המסע כל עוד יש מחפשים בשטח${who ? `: ${who}` : ''}. אפשר לסיים כשכולם סיימו פעילות.`;
}

const MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. המסע לא הסתיים.',
  MISSION_ENDED: 'המסע כבר הסתיים. רעננו את המסך.',
  FORBIDDEN: 'אין הרשאה לסיים את המסע.',
  NOT_FOUND: 'המסע לא נמצא. רעננו את המסך.',
};

/** A Hebrew message for a failed end of the mission, as located (UC-C16) or stopped (UC-C17). */
export function endLocatedErrorMessage(error: unknown, invalid = 'המיקום או הזמן אינם תקינים.'): string {
  if (error instanceof ApiRequestError && error.code === 'VALIDATION_ERROR') return invalid;
  if (error instanceof ApiRequestError && error.code === 'SEARCHERS_IN_FIELD') return inFieldMessage(error.details);
  return (error instanceof ApiRequestError && MESSAGES[error.code]) || 'המסע לא הסתיים. נסו שוב.';
}
