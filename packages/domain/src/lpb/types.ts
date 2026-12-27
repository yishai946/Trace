import type { LpbGroup } from './categories';

/** Where in the book a table is printed, for the "what is this based on" screen. */
export interface LpbSource {
  printedPage: number;
  pdfPage: number;
}

export interface LpbCategory {
  id: string;
  nameHe: string;
  nameEn: string;
  group: LpbGroup;
  /** Cases behind the category; null when the book does not print one. */
  casesInBook: number | null;
  firstPrintedPage: number;
  printedPages: string;
  note: string | null;
}

/** Which ground a table is for. The book splits by climate (and mountain or flat); some categories by age or study. */
export interface LpbTableScope {
  category: string;
  subgroup: string | null;
  climate: string | null;
  terrain: string | null;
  source: LpbSource;
}

/** Distance from the last known point in km at which 25/50/75/95% were found; null where the book is blank. */
export interface LpbDistanceTable extends LpbTableScope {
  n: number | null;
  p25: number | null;
  p50: number | null;
  p75: number | null;
  p95: number | null;
  /** A cell the book prints as text and not as a number ('NA', '*(withheld)'), by percentile label. */
  raw: Readonly<Record<string, string>>;
}

/** Share (0-100) of cases found at each kind of place; a place the book leaves blank is null. */
export interface LpbFindLocationTable extends LpbTableScope {
  n: number | null;
  places: Readonly<Record<string, number | null>>;
}

/** Share (0-100) of cases by scenario (lost, medical, ...); blank cells are null. */
export interface LpbScenarioTable extends LpbTableScope {
  n: number | null;
  scenarios: Readonly<Record<string, number | null>>;
}

/**
 * The dispersion angle: how far, in degrees (0 to 180, to the right or left), the find location lies from the direction
 * of travel or the intended destination, as seen from the last known point. 25/50/75/95% of the cases lie within the
 * angle; null where the book is blank.
 */
export interface LpbDispersionTable extends LpbTableScope {
  n: number | null;
  p25: number | null;
  p50: number | null;
  p75: number | null;
  p95: number | null;
}
