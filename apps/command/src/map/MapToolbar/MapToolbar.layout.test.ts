import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder. jsdom has no layout, so the rules themselves are what is checked (#1096).
const css = readFileSync(join(process.cwd(), 'src/map/MapToolbar/MapToolbar.module.css'), 'utf8');

describe('MapToolbar on a short phone', () => {
  it('is a row, so it ends far above the "+" button and the sheet', () => {
    expect(css).toMatch(/\(height <= 800px\) \{\s*\.toolbar \{\s*flex-direction: row;/);
  });
});
