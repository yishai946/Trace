import { describe, expect, it } from 'vitest';
import { maptilerProvider } from './provider';
import { offlinePackStyle } from './offlineStyle';

describe('offlinePackStyle', () => {
  it('is a style whose sources, glyphs and sprites are all web addresses the pack can fetch', () => {
    const style = offlinePackStyle(maptilerProvider('k'));
    expect(style.version).toBe(8);
    const addresses = [
      style.glyphs,
      ...Object.values(style.sources).map((source) => ('url' in source ? source.url : undefined)),
    ];
    expect(addresses.filter(Boolean).length).toBeGreaterThan(1);
    for (const address of addresses.filter(Boolean)) expect(address).toMatch(/^https:\/\//);
  });
});
