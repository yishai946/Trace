import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder. jsdom has no layout, so the rules themselves are what is checked (#1096).
const css = readFileSync(join(process.cwd(), 'src/map/MissionMap/NavControls/NavControls.module.css'), 'utf8');

describe('NavControls on a phone', () => {
  it('keeps its buttons at full size: a column with no room scrolls', () => {
    expect(css).toMatch(/\.column > \* \{\s*flex-shrink: 0;/);
  });

  it('reaches down to the sheet on a short phone, where the layers tile is not under it', () => {
    const short = css.slice(css.indexOf('(height <= 800px)'));
    expect(short).toMatch(/max-height: calc\([^;]*var\(--sheet-max, 45%\)[^;]*\);/);
    expect(short).not.toContain('--map-thumb');
  });
});
