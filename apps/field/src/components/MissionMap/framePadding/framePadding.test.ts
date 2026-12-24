import { size, spacing } from '@trace/design';
import { describe, expect, it } from 'vitest';
import { framePadding } from '.';

describe('framePadding', () => {
  it('leaves an even margin around a plain map', () => {
    expect(framePadding(false)).toEqual({
      top: spacing.space7,
      bottom: spacing.space7,
      left: spacing.space7,
      right: spacing.space7,
    });
  });

  it('keeps the area clear of the notice at the top and the reports button at the bottom of the mission map', () => {
    const padding = framePadding(true);
    expect(padding.top).toBeGreaterThanOrEqual(size.controlHLg + spacing.space6 * 2);
    expect(padding.bottom).toBeGreaterThanOrEqual(size.controlHLg + spacing.space6 * 2);
    expect(padding.left).toBeGreaterThanOrEqual(size.touchTarget + spacing.space6);
    expect(padding.right).toBe(spacing.space7);
  });
});
