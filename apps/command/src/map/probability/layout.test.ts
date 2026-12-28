import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder.
const css = readFileSync(join(process.cwd(), 'src/map/probability/probability.module.css'), 'utf8');

/** The declarations of the first rule for `selector` inside the media query for screens up to `width`. */
function ruleUpTo(width: number, selector: string): string {
  const media = css.slice(css.indexOf(`@media (width <= ${width}px) {`));
  const match = new RegExp(String.raw`^\s*${selector.replace(/[.():]/g, String.raw`\$&`)}\s*\{([^}]*)\}`, 'm').exec(
    media,
  );
  return match?.[1] ?? '';
}

// On a phone the map's navigation column takes the inline start from the app bar down to the layers tile, so the tools
// cannot stand above the tile (issue #1034). jsdom has no layout, so the rule itself is what is checked.
describe('probability map layout on a phone', () => {
  it('puts the tools beside the layers tile and above the attribution strip', () => {
    const tools = ruleUpTo(768, '.tools');
    expect(tools).toMatch(/inset-inline-start:\s*calc\(var\(--space-6\) \* 2 \+ var\(--map-thumb\)\)/);
    expect(tools).toMatch(/bottom:\s*calc\(min\(var\(--sheet-h\), 45%\) \+ var\(--control-h\)\)/);
  });

  it('ends the messages above the tools only when there are tools, keeping room for the close button', () => {
    expect(ruleUpTo(768, '.notices')).toMatch(/max-height:\s*20%/);
    expect(ruleUpTo(480, '.dock:has(.tools) .notices')).toMatch(/max-height:\s*max\(\s*var\(--touch-target\)/);
  });
});
