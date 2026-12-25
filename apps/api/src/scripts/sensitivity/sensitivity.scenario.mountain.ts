import { buildingDistance, distancesOf, noise, wavyLineDistance } from './sensitivity.landscape';
import type { Landscape, Scenario } from './sensitivity.landscape';

/** Hilly northern ground: steep ridges, woods on the gentle slopes, bare rock on the steep ones, a road, two trails. */
const landscape: Landscape = (x, y) => {
  // A band of cliffs across the hills, where the steepest point of a cell passes 60 degrees.
  const cliff = Math.abs(y - 0.4 * x - 1800) / 1.077 < 150;
  const ridge = Math.max(0, 6 + 34 * noise(x, y, 2200, 11) ** 1.4 + 6 * (noise(x, y, 300, 12) - 0.5));
  const slopeDeg = cliff ? 66 + 8 * noise(x, y, 120, 14) : ridge;
  const pond = Math.hypot(x + 2500, y + 3000) - 300;
  const village = Math.hypot(x + 3000, y - 2000) < 450;
  const woodsLevel = noise(x, y, 1200, 13);
  const landCover =
    pond < 0
      ? 'water'
      : village
        ? 'built'
        : slopeDeg > 32
          ? 'bare'
          : woodsLevel > 0.45 && slopeDeg < 26
            ? 'tree'
            : woodsLevel > 0.3
              ? 'shrub'
              : 'grass';
  return {
    inSea: false,
    landCover,
    slopeDeg,
    distances: distancesOf({
      road: Math.abs(y - 0.3 * x - 1000) / 1.044,
      trail: Math.min(wavyLineDistance(x, y, -800, 500, 1400), wavyLineDistance(x, y, 3000, 700, 1800)),
      waterway: Math.min(wavyLineDistance(x, y, 1500, 800, 2600), wavyLineDistance(x, y, -4500, 500, 2000)),
      water: Math.max(0, pond),
      building: village ? buildingDistance(x + 3000, y - 2000, 60, 0.5, 6) : 4000,
    }),
  };
};

export const MOUNTAIN: Scenario = {
  id: 'mountain',
  title: 'אזור הררי (הגליל)',
  description:
    'שטח הררי עם מדרונות עד כ־45 מעלות ורצועת מצוקים: יער על המדרונות המתונים, סלע חשוף על התלולים, כביש, שני שבילים, נחלים, בריכה וכפר קטן. מטייל, בסביבה ממוזגת הררית.',
  lkp: [35.4, 32.98],
  categoryId: 'hiker',
  terrainType: 'temperate-mountain',
  landscape,
  clues: [
    { source: 'witness', x: 3500, y: 4200 },
    { source: 'self', x: -2800, y: -2600 },
  ],
  searched: (x, y) =>
    Math.hypot(x + 1200, y - 1500) < 3000 ? [0.12, Math.hypot(x + 1200, y - 1500) < 1500 ? 0.08 : 0] : [],
};
