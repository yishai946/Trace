import { buildingDistance, distancesOf, gridLineDistance, noise, wavyLineDistance } from './sensitivity.landscape';
import type { Landscape, Scenario } from './sensitivity.landscape';

/** A dense inland city: buildings, a street grid, parks, a stream channel and a pond. */
const landscape: Landscape = (x, y) => {
  const pond = Math.hypot(x - 700, y + 600) - 120;
  const park = noise(x, y, 600, 31) > 0.7;
  const landCover = pond < 0 ? 'water' : park ? (noise(x, y, 250, 32) > 0.5 ? 'tree' : 'grass') : 'built';
  return {
    inSea: false,
    landCover,
    slopeDeg: 0.5 + 2.5 * noise(x, y, 500, 33),
    distances: distancesOf({
      road: Math.min(gridLineDistance(x, 150, 50), gridLineDistance(y, 180, 30)),
      trail: park ? wavyLineDistance(x, y, 400, 100, 500) : 900,
      waterway: wavyLineDistance(x, y, -900, 150, 1200),
      water: Math.max(0, pond),
      building: park ? 120 : buildingDistance(x, y, 40, 0.7, 34),
    }),
  };
};

export const CITY: Scenario = {
  id: 'city',
  title: 'עיר צפופה (פתח תקווה)',
  description:
    'עיר פנימית צפופה: בניינים ורשת רחובות, גנים, תעלת נחל ובריכה. ילד בן 4–6, בסביבה עירונית, עם עשרה דיווחים שנכללו כרמזים.',
  lkp: [34.89, 32.09],
  categoryId: 'child-4-6',
  terrainType: 'urban',
  landscape,
  // Ten reports, more than the clues can take together, so the cap on their total mass binds.
  clues: [
    ...[0, 1, 2, 3].map((index) => ({ source: 'self' as const, x: -1300 + index * 450, y: -700 + index * 380 })),
    ...[0, 1, 2, 3, 4, 5].map((index) => ({ source: 'witness' as const, x: 900 - index * 350, y: 1100 - index * 420 })),
  ],
  searched: (x, y) => (Math.hypot(x - 300, y - 200) < 900 ? [0.12, Math.hypot(x - 300, y - 200) < 500 ? 0.08 : 0] : []),
};
