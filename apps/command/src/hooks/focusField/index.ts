/**
 * Moves focus to the first field a failed submit asks to fix, so a keyboard or screen-reader user lands on it instead
 * of staying on the submit button. It waits one tick for the invalid marks to render, and does nothing when the form
 * is gone or no field matches (a point chosen on the map has no input).
 */
export function focusField(form: HTMLElement | null, selector = '[aria-invalid="true"]'): void {
  setTimeout(() => {
    const field = form?.querySelector<HTMLElement>(selector);
    field?.focus();
  }, 0);
}
