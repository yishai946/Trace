import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder.
const css = readFileSync(join(process.cwd(), 'src/mission/ComposeMessage/ComposeMessage.module.css'), 'utf8');

/** The declarations of the first rule for `selector` (a rule outside any media query). */
function rule(selector: string): string {
  const match = new RegExp(String.raw`^${selector.replaceAll('.', '\\.')}\s*\{([^}]*)\}`, 'm').exec(css);
  return match?.[1] ?? '';
}

// The page is not allowed to grow past the window. The new-message form is its tallest part, so it is capped at the
// page's height and scrolls inside. jsdom has no layout, so the rules themselves are what is checked.
describe('ComposeMessage layout', () => {
  it('caps the new-message panel at the height of the page', () => {
    expect(rule('.compose')).toMatch(/max-height:\s*100%/);
    expect(rule('.compose .formBody')).toMatch(/min-height:\s*0/);
    expect(rule('.compose .formBody')).toMatch(/overflow-y:\s*auto/);
  });
});
