import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder.
const css = readFileSync(join(process.cwd(), 'src/map/probability/probability.module.css'), 'utf8');

/** The declarations of `selector` inside the first phone media query. */
function phoneRule(selector: string): string {
  const phone = css.slice(css.indexOf('@media (width <= 768px) {'));
  const match = new RegExp(String.raw`^\s*\.${selector}\s*\{([^}]*)\}`, 'm').exec(phone);
  return match?.[1] ?? '';
}

// On a phone the map's navigation column takes the inline start from the app bar down to the layers tile, so the tools
// cannot stand above the tile (issue #1034). jsdom has no layout, so the rule itself is what is checked.
describe('probability map layout on a phone', () => {
  it('puts the tools beside the layers tile, past its width and the navigation column', () => {
    expect(phoneRule('tools')).toMatch(/inset-inline-start:\s*calc\(var\(--space-6\) \* 2 \+ var\(--map-thumb\)\)/);
    expect(phoneRule('tools')).toMatch(/bottom:\s*calc\(min\(var\(--sheet-h\), 45%\) \+ var\(--space-6\) \* 2\)/);
  });

  it('ends the messages above the tools', () => {
    expect(phoneRule('notices')).toMatch(/max-height:\s*min\([^;]*var\(--touch-target\)/);
  });
});
