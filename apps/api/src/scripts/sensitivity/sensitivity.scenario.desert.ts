import { buildingDistance, distancesOf, noise, wavyLineDistance } from './sensitivity.landscape';
import type { Landscape, Scenario } from './sensitivity.landscape';

/** Open desert: bare ground, shrubs along the dry streams, one road, a few buildings, an escarpment to the east. */
const landscape: Landscape = (x, y) => {
  const wadi = Math.min(wavyLineDistance(x, y, 2200, 500, 2800), wavyLineDistance(x, y, -3000, 800, 3500));
  const escarpment = x > 4000 && x < 4700;
  const slopeDeg = escarpment ? 30 + 12 * noise(x, y, 200, 21) : 1 + 6 * noise(x, y, 900, 22);
  const landCover =
    wadi < 250 && noise(x, y, 300, 23) > 0.35 ? 'shrub' : noise(x, y, 4000, 24) > 0.8 ? 'grass' : 'bare';
  return {
    inSea: false,
    landCover,
    slopeDeg,
    distances: distancesOf({
      road: Math.abs(y + 2000),
      trail: wavyLineDistance(x, y, 600, 300, 1900) + 60,
      waterway: wadi,
      building: buildingDistance(x, y, 1500, 0.1, 25),
    }),
  };
};

export const DESERT: Scenario = {
  id: 'desert',
  title: 'מדבר פתוח (הנגב)',
  description: 'מישור מדברי חשוף: סבך לאורך נחלים יבשים, כביש אחד, שביל, מבנים מעטים ומצוק במזרח. מטייל, בסביבה יבשה.',
  lkp: [34.78, 30.85],
  categoryId: 'hiker',
  terrainType: 'dry-flat',
  landscape,
  clues: [
    { source: 'witness', x: -2500, y: 1500 },
    { source: 'self', x: 1800, y: -2800 },
  ],
  searched: (x, y) =>
    Math.hypot(x - 600, y + 400) < 2500 ? [0.12, Math.hypot(x - 600, y + 400) < 1200 ? 0.08 : 0] : [],
};
