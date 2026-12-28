import type { KeyboardEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { blockEnterSubmit } from './blockEnterSubmit';

const press = (key: string, target: EventTarget) => {
  const preventDefault = vi.fn();
  // Only what the helper reads.
  blockEnterSubmit({ key, target, preventDefault } as unknown as KeyboardEvent<HTMLElement>);
  return preventDefault;
};

describe('blockEnterSubmit', () => {
  it('stops Enter in a text box', () => {
    expect(press('Enter', document.createElement('input'))).toHaveBeenCalled();
  });

  it('leaves other keys and other elements alone', () => {
    expect(press('a', document.createElement('input'))).not.toHaveBeenCalled();
    expect(press('Enter', document.createElement('button'))).not.toHaveBeenCalled();
  });
});
