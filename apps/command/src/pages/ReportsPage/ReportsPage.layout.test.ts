import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests run from the app's folder.
const css = readFileSync(join(process.cwd(), 'src/pages/ReportsPage/ReportsPage.module.css'), 'utf8');

/** The declarations of the first rule for `selector` (a rule outside any media query). */
function rule(selector: string): string {
  const match = new RegExp(String.raw`^${selector.replace('.', '\\.')}\s*\{([^}]*)\}`, 'm').exec(css);
  return match?.[1] ?? '';
}

// A long list of reports made the whole document scroll: every box between the panel and the rows passes its height on.
// jsdom has no layout, so the rules themselves are what is checked.
describe('ReportsPage layout', () => {
  it('keeps a long list of reports inside its panel', () => {
    expect(rule('.tabs')).toMatch(/flex-direction:\s*column/);
    expect(rule('.tabs')).toMatch(/min-height:\s*0/);
    expect(rule('.rows')).toMatch(/min-height:\s*0/);
    expect(rule('.rows')).toMatch(/overflow-y:\s*auto/);
  });
});
