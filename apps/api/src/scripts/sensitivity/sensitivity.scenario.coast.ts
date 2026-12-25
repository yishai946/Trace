import { buildingDistance, distancesOf, gridLineDistance, noise, wavyLineDistance } from './sensitivity.landscape';
import type { Landscape, Scenario } from './sensitivity.landscape';

const coastX = (y: number): number => -1800 + 400 * Math.sin(y / 2500);

/** A flat coastal city, the sea to the west, fields and a stream to the east. */
const landscape: Landscape = (x, y) => {
  const shore = x - coastX(y);
  const inSea = shore < 0;
  const cityCore = Math.hypot(x - 500, y) < 6000;
  const built = cityCore && noise(x, y, 500, 1) > 0.3 && shore > 150;
  const roadSpacing = cityCore ? 400 : 2500;
  const road = Math.min(gridLineDistance(x, roadSpacing, 120), gridLineDistance(y, roadSpacing, 80));
  const landCover = inSea
    ? 'water'
    : built
      ? 'built'
      : shore < 500
        ? 'bare'
        : noise(x, y, 900, 2) > 0.55
          ? 'grass'
          : 'crop';
  return {
    inSea,
    landCover,
    slopeDeg: 0.5 + 3 * noise(x, y, 700, 3),
    distances: distancesOf({
      road,
      trail: wavyLineDistance(x, y, -3500, 200, 1500) + 40,
      waterway: wavyLineDistance(x, y, 6000, 600, 3000),
      coastline: Math.abs(shore),
      building: cityCore ? buildingDistance(x, y, 60, 0.45, 4) : buildingDistance(x, y, 400, 0.08, 5),
    }),
  };
};

export const COAST: Scenario = {
  id: 'coast',
  title: 'עיר חופית (אשקלון)',
  description:
    'עיר שטוחה על חוף הים: הים ממערב, רשת רחובות צפופה במרכז, שדות ונחל במזרח. אדם עם דמנציה, בסביבה עירונית.',
  lkp: [34.5743, 31.6688],
  categoryId: 'dementia',
  terrainType: 'urban',
  landscape,
  clues: [
    { source: 'witness', x: 1800, y: 2200 },
    { source: 'self', x: 3200, y: -1500 },
  ],
  searched: (x, y) =>
    Math.hypot(x - 900, y - 300) < 1800 ? [0.12, Math.hypot(x - 900, y - 300) < 900 ? 0.08 : 0] : [],
};
