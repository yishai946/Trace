import { describe, expect, it } from 'vitest';
import { applyDocumentDirection } from '.';

describe('applyDocumentDirection', () => {
  it('makes the web document Hebrew and right to left', () => {
    const doc = document.implementation.createHTMLDocument();
    applyDocumentDirection(doc);
    expect(doc.documentElement.getAttribute('dir')).toBe('rtl');
    expect(doc.documentElement.getAttribute('lang')).toBe('he');
  });
});
