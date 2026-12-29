import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder. jsdom has no layout, so the rule itself is what is checked (#1226).
const css = readFileSync(join(process.cwd(), 'src/App/App.module.css'), 'utf8');

describe('the workspace on a phone', () => {
  it('starts the notice past the map tools column, so its tab stays pressable', () => {
    expect(css).toMatch(
      /\.notice \{\s*inset-inline-start: calc\(var\(--space-6\) \* 2 \+ var\(--touch-target\) \+ var\(--space-2\) \* 2\);/,
    );
  });
});
