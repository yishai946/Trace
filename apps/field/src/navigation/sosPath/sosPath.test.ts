import { describe, expect, it } from 'vitest';
import { isSosPath, sosFrom } from '.';
import { routes } from '../routes';

describe('sosPath', () => {
  it('opens SOS over a report form, and in its tab from anywhere else', () => {
    for (const form of [routes.report, routes.sighting, routes.reportEdit]) {
      expect(sosFrom(form)).toBe(routes.sosOverForm);
    }
    // Already over a form (a tapped SOS alert): it stays there.
    expect(sosFrom(routes.sosOverForm)).toBe(routes.sosOverForm);
    expect(sosFrom(routes.map)).toBe(routes.sos);
  });

  it('knows both places of the SOS screen', () => {
    expect(isSosPath(routes.sos)).toBe(true);
    expect(isSosPath(routes.sosOverForm)).toBe(true);
    expect(isSosPath(routes.map)).toBe(false);
  });
});
