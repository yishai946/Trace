import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder. jsdom has no layout, so the rules themselves are what is checked (#1096).
const css = readFileSync(join(process.cwd(), 'src/mission/PhoneMissionScreen/PhoneMissionScreen.module.css'), 'utf8');

describe('PhoneMissionScreen on a short phone', () => {
  it('opens the sheet lower, so the map controls have room', () => {
    expect(css).toMatch(/\(height <= 700px\) \{\s*\.stage \{\s*--sheet-max: max\(30%,/);
  });
});

describe('PhoneMissionScreen on a phone in landscape (#1235)', () => {
  const landscape = css.slice(css.indexOf('(500px <= width <= 768px) and (height <= 500px)'));

  it('keeps the map beside the sheet, with nothing under it', () => {
    expect(landscape).toMatch(/--sheet-max: 0px;\s*--sheet-cover: 0px;/);
    expect(landscape).toMatch(/--sheet-side: 35%;/);
    expect(landscape).toMatch(/margin-inline-end: var\(--sheet-side\);/);
  });

  it('keeps stacked alerts short on a short phone', () => {
    expect(css).toMatch(/\.alerts \{\s*max-height: calc\(var\(--touch-target\) \* 2\);/);
  });
});
