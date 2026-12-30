import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder.
const css = readFileSync(join(process.cwd(), 'src/pages/MissionDetailsPage/MissionDetailsPage.module.css'), 'utf8');

/** The declarations of the first rule for `selector` (a rule outside any media query). */
function rule(selector: string): string {
  const match = new RegExp(String.raw`^${selector.replace('.', '\\.')}\s*\{([^}]*)\}`, 'm').exec(css);
  return match?.[1] ?? '';
}

// The page's checkbox and selects hold a visually hidden input (position: absolute). Without a positioned ancestor
// inside the page it stays at the bottom of the scroll area's content, outside its clip, and makes the whole document
// scroll (issue #922). jsdom has no layout, so the rule itself is what is checked.
describe('MissionDetailsPage layout', () => {
  it.each(['.details', '.scroll'])('%s contains the visually hidden inputs of the page', (selector) => {
    expect(rule(selector)).toMatch(/position:\s*relative/);
  });

  // A long list of recent changes stretched the whole page: the three columns must take only the height the window leaves.
  it('keeps the columns within the window, so a long list scrolls in its own card', () => {
    expect(rule('.bento')).toMatch(/flex:\s*1 1 0/);
    expect(rule('.bento')).toMatch(/grid-template-rows:\s*minmax\(0, 1fr\)/);
    expect(rule('.bento')).toMatch(/min-height:\s*0/);
    expect(rule('.col')).toMatch(/min-height:\s*0/);
    expect(rule('.changesList')).toMatch(/overflow-y:\s*auto/);
  });
});
