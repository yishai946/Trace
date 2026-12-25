import type { GeoBbox } from '@trace/geo';

/**
 * OpenStreetMap is loaded in blocks of this many degrees (about 9 by 11 km): small enough for one Overpass request,
 * and a block that was loaded is never asked for again.
 */
export const OSM_CHUNK_DEGREES = 0.1;

export interface OsmChunk {
  key: string;
  box: GeoBbox;
}

/** The blocks that overlap `box`. */
export function osmChunksOf(box: GeoBbox, size = OSM_CHUNK_DEGREES): OsmChunk[] {
  const chunks: OsmChunk[] = [];
  const lastX = Math.ceil(box.east / size) - 1;
  const lastY = Math.ceil(box.north / size) - 1;
  for (let y = Math.floor(box.south / size); y <= lastY; y += 1) {
    for (let x = Math.floor(box.west / size); x <= lastX; x += 1) {
      chunks.push({
        key: `${x}_${y}`,
        box: { west: x * size, south: y * size, east: (x + 1) * size, north: (y + 1) * size },
      });
    }
  }
  return chunks;
}
