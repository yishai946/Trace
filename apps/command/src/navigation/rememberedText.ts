import { useState } from 'react';
import { onLocationReset } from './location';

/**
 * Text a screen keeps while the console is open but must not put in the address, such as a search by a person's name:
 * it is there again when the screen is returned to, and gone on a reload or sign-out.
 */
const remembered = new Map<string, string>();
onLocationReset(() => remembered.clear());

export function useRememberedText(key: string): [string, (value: string) => void] {
  const [value, setValue] = useState(() => remembered.get(key) ?? '');
  return [
    value,
    (next) => {
      remembered.set(key, next);
      setValue(next);
    },
  ];
}
