// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { tabsFor } from '.';

describe('tabsFor', () => {
  it('keeps SOS while it can be sent', () => {
    expect(tabsFor({ sosAvailable: true }).map((t) => t.name)).toContain('sos');
  });

  it('hides SOS once the mission or the activity ended', () => {
    const names = tabsFor({ sosAvailable: false }).map((t) => t.name);
    expect(names).not.toContain('sos');
    expect(names).toEqual(['map', 'reports', 'messages', 'more']);
  });
});
