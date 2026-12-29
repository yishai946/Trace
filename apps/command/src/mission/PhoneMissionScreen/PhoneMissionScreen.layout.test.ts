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
