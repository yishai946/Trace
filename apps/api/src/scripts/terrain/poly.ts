/**
 * The outline in a Geofabrik `.poly` file as a WKT multipolygon. The file is a name, then one section per ring (a name,
 * `longitude latitude` lines, `END`), then `END`. A ring whose name starts with `!` is a hole; the Israel extract has
 * none, so one is refused rather than filled.
 */
export function multiPolygonOfPoly(text: string): string {
  const rings: string[] = [];
  let ring: string[] | null = null;
  for (const line of text.split('\n').slice(1)) {
    const words = line.trim().split(/\s+/);
    const [first = ''] = words;
    if (first === '') continue;
    if (ring === null) {
      if (first === 'END') break;
      if (first.startsWith('!')) throw new Error('The outline has a hole, which is not supported');
      ring = [];
    } else if (first === 'END') {
      rings.push(`((${ring.join(',')}))`);
      ring = null;
    } else {
      const [lng, lat] = words.map(Number);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) throw new Error(`Bad line in the outline: "${line}"`);
      ring.push(`${lng} ${lat}`);
    }
  }
  if (rings.length === 0 || ring !== null) throw new Error('The outline is incomplete');
  return `MULTIPOLYGON(${rings.join(',')})`;
}
