import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder. jsdom has no layout, so the rules themselves are what is checked (#1096).
const css = readFileSync(join(process.cwd(), 'src/map/MissionMap/MissionMap.module.css'), 'utf8');
const short = css.slice(css.indexOf('(height <= 800px)'));

describe('MissionMap on a short phone', () => {
  it('puts the layers tile and the "+" button side by side, away from the navigation column', () => {
    expect(short).toMatch(/\.layers \{\s*inset-inline: auto var\(--space-6\);/);
    expect(short).toMatch(/\.add \{\s*inset-inline-end: calc\(var\(--space-6\) \* 2 \+ var\(--map-thumb\)\);/);
  });

  it('keeps the drawing instructions clear of the navigation column and under the toolbar row', () => {
    expect(short).toMatch(/\.root:has\(\.toolbar > \*\) \.hint \{/);
  });

  it('steps the "+" button and the layers tile aside for those instructions', () => {
    expect(short).toMatch(
      /\.root:has\(\.toolbar > \*\) \.add,\s*\.root:has\(\.toolbar > \*\) \.layers \{\s*display: none;/,
    );
  });
});

const landscape = css.slice(css.lastIndexOf('(500px <= width <= 768px) and (height <= 500px)'));

describe('MissionMap on a phone in landscape (#1235)', () => {
  it('lowers the layers tile and the "+" button to the edge of the map, which no sheet covers', () => {
    expect(landscape).toMatch(/\.layers,\s*\.add \{\s*bottom: var\(--space-6\);/);
  });

  it('gives the compass and the measurement cancel a full touch target', () => {
    expect(css).toMatch(/\.needle,\s*\.turn \{\s*width: var\(--touch-target\);\s*height: var\(--touch-target\);/);
    expect(css).toMatch(/\.hintAction \{\s*min-width: var\(--touch-target\);\s*min-height: var\(--touch-target\);/);
  });
});

describe('MissionMap drawing on a phone in landscape (#1235)', () => {
  it('lets the toolbar use the height down to the edge and puts the instructions there', () => {
    expect(landscape).toMatch(/\.toolbar \{[^}]*max-height: calc\(100% - [^;]*var\(--space-4\)\);/);
    expect(landscape).toMatch(/\.hint \{\s*top: auto;\s*bottom: var\(--space-2\);/);
  });
});
