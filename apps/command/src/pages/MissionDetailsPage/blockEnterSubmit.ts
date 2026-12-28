import type { KeyboardEvent } from 'react';

/** Enter in a text box of a part that sits inside the details form but is not one of its fields must not submit the form. */
export function blockEnterSubmit(event: KeyboardEvent<HTMLElement>) {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
}
