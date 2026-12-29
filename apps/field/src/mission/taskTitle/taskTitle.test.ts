import { describe, expect, it } from 'vitest';
import { isolate } from '../../i18n/rtl';
import { taskTitle } from '.';

describe('taskTitle', () => {
  it.each([
    ['searching', `בחיפוש, ${isolate('ואדי')}`],
    ['paused', `בהשהיה, ${isolate('ואדי')}`],
    ['finished', `החיפוש הסתיים, ${isolate('ואדי')}`],
    ['ready', `שיבוץ לפוליגון ${isolate('ואדי')}`],
  ] as const)('names the task and its polygon: %s', (status, title) => {
    expect(taskTitle(status, 'ואדי')).toBe(title);
  });

  it('leaves the name out until it is known', () => {
    expect(taskTitle('searching', undefined)).toBe('בחיפוש');
    expect(taskTitle('ready', undefined)).toBe('שובצת לפוליגון');
  });
});
