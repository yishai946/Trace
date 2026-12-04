/** Unicode LEFT-TO-RIGHT ISOLATE and POP DIRECTIONAL ISOLATE. */
export const LRI = '⁦';
export const PDI = '⁩';

/**
 * Numbers, phone numbers, coordinates and codes are written left to right inside Hebrew text (brand book). The
 * isolate keeps their characters in order without moving the Hebrew around them.
 */
export function ltr(value: string | number): string {
  return `${LRI}${value}${PDI}`;
}

/** FIRST STRONG ISOLATE: a name typed by a person (a polygon, a searcher) may be Hebrew or Latin; it keeps its own order. */
export function isolate(value: string | number): string {
  return `\u2068${value}\u2069`;
}

/** A location with its accuracy ("±5 מ׳"): the sign stays with its number, and the unit after them. */
export function fixText(coordinates: string, accuracy: number | null): string {
  const place = ltr(coordinates);
  return accuracy === null ? place : `${place} ${ltr(`±${Math.round(accuracy)}`)} מ׳`;
}

/**
 * On Android and iOS the app is forced right to left by the expo-localization plugin (`forcesRTL` in app.json).
 * The web build has no such switch, so the root layout marks the document itself.
 */
export function applyDocumentDirection(doc: Document): void {
  doc.documentElement.dir = 'rtl';
  doc.documentElement.lang = 'he';
}
