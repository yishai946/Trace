/** The land cover classes of ESA WorldCover (2021, v200), by the pixel value the product uses. */
export const LAND_COVER_CODES = {
  tree: 10,
  shrub: 20,
  grass: 30,
  crop: 40,
  built: 50,
  bare: 60,
  snow: 70,
  water: 80,
  wetland: 90,
  mangrove: 95,
  moss: 100,
} as const;

export type LandCover = keyof typeof LAND_COVER_CODES;

const isLandCover = (name: string): name is LandCover => name in LAND_COVER_CODES;
const NAMES = Object.keys(LAND_COVER_CODES).filter(isLandCover);

/** The class of a WorldCover pixel value, or `null` for 0 (no data) and any value the product does not define. */
export function landCoverOfCode(code: number): LandCover | null {
  return NAMES.find((name) => LAND_COVER_CODES[name] === code) ?? null;
}
