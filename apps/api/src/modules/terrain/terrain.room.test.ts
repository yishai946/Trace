import { describe, expect, it } from 'vitest';
import { databaseLimitBytes } from './terrain.room';

describe('the database limit', () => {
  it('is the disk’s in production, none elsewhere, and the variable wins', () => {
    expect(databaseLimitBytes('production', undefined)).toBe(280 * 1024 * 1024);
    expect(databaseLimitBytes('development', undefined)).toBeUndefined();
    expect(databaseLimitBytes('production', 1000)).toBe(1000 * 1024 * 1024);
  });
});
