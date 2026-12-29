// @vitest-environment node
/// <reference types="node" />
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { routes, tabs } from '.';

const appDir = fileURLToPath(new URL('../../app/', import.meta.url));
// Expo Router: a route `/x` is `x.tsx` in the app folder or in a group such as `(mission)`.
const routeFileExists = (href: string) => {
  const file = href === '/' ? 'index' : href.slice(1);
  return [`${appDir}${file}.tsx`, `${appDir}(mission)/${file}.tsx`].some(existsSync);
};

describe('routes', () => {
  it('has a screen for every route of the Field app', () => {
    expect(Object.keys(routes).sort()).toEqual(
      [
        'history',
        'join',
        'login',
        'map',
        'messages',
        'missingPerson',
        'more',
        'myMissions',
        'name',
        'notifications',
        'profile',
        'report',
        'reportEdit',
        'reports',
        'sighting',
        'sos',
        'start',
      ].sort(),
    );
    for (const href of Object.values(routes)) expect(routeFileExists(href), href).toBe(true);
  });

  it('puts the five mission tabs in the order of the redesign (#1139), without SOS (#570)', () => {
    expect(tabs.map((t) => t.label)).toEqual(['מפה', 'הנעדר', 'דיווחים', 'הודעות', 'עוד']);
    expect(tabs.map((t) => t.href)).toEqual([
      routes.map,
      routes.missingPerson,
      routes.reports,
      routes.messages,
      routes.more,
    ]);
  });

  it('gives every tab a distinct name', () => {
    expect(new Set(tabs.map((t) => t.name)).size).toBe(tabs.length);
  });
});
