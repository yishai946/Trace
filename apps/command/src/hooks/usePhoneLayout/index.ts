import { useMediaQuery } from '../useMediaQuery';

/**
 * Command's phone layout (Trace Console "Command בטלפון", wireframes Cm*): up to 768px wide.
 * The stylesheets repeat this width in their `@media (width <= 768px)` rules, since CSS cannot read it from here.
 */
export const PHONE_QUERY = '(width <= 768px)';

/** Whether the window is phone-sized, updated as it is resized or rotated. */
export function usePhoneLayout(): boolean {
  return useMediaQuery(PHONE_QUERY);
}
