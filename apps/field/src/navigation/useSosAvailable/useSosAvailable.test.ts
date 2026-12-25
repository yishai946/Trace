// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { sosAvailableFor } from '.';

describe('sosAvailableFor', () => {
  it('is available while the mission and the activity go on', () => {
    expect(sosAvailableFor({ missionEnded: false, activityEnded: false })).toBe(true);
  });

  it('is not available once the mission or the activity ended', () => {
    expect(sosAvailableFor({ missionEnded: true, activityEnded: false })).toBe(false);
    expect(sosAvailableFor({ missionEnded: false, activityEnded: true })).toBe(false);
  });
});
