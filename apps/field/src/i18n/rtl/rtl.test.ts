import { describe, expect, it } from 'vitest';
import { applyDocumentDirection, fixText, isolate, ltr, LRI, PDI } from '.';

describe('ltr', () => {
  it('isolates numbers and codes so they read left to right inside Hebrew text', () => {
    expect(ltr('052-340-1187')).toBe(`${LRI}052-340-1187${PDI}`);
    expect(`קוד ${ltr('K7-4Q2')}`).toBe(`קוד ⁦K7-4Q2⁩`);
  });

  it('accepts numbers', () => {
    expect(ltr(82)).toBe(`${LRI}82${PDI}`);
  });
});

describe('isolate', () => {
  it('keeps a name of unknown script in place inside a Hebrew sentence', () => {
    expect(isolate('A')).toBe('\u2068A\u2069');
    expect(`בחיפוש, ${isolate('tamar 40')}`).toBe('בחיפוש, \u2068tamar 40\u2069');
  });
});

describe('fixText', () => {
  it('keeps the plus-minus sign and the number of the accuracy in one left-to-right run', () => {
    expect(fixText('32.0853, 34.7818', 5)).toBe(`${LRI}32.0853, 34.7818${PDI} ${LRI}±5${PDI} מ׳`);
  });

  it('is only the coordinates when the accuracy is unknown', () => {
    expect(fixText('32.0853, 34.7818', null)).toBe(`${LRI}32.0853, 34.7818${PDI}`);
  });
});

describe('applyDocumentDirection', () => {
  it('makes the web document Hebrew and right to left', () => {
    const doc = document.implementation.createHTMLDocument();
    applyDocumentDirection(doc);
    expect(doc.documentElement.getAttribute('dir')).toBe('rtl');
    expect(doc.documentElement.getAttribute('lang')).toBe('he');
  });
});
