import { describe, expect, it } from 'vitest';
import { readAcrossTiles, type TileReader } from './terrain.grid';

/** Tiles of 4 pixels whose value says which tile and pixel it is: tile * 100 + row * 4 + col. */
function fakeTiles(missing: string[] = []) {
  const opened: string[] = [];
  const open = async (tileX: number, tileY: number): Promise<TileReader | null> => {
    opened.push(`${tileX},${tileY}`);
    if (missing.includes(`${tileX},${tileY}`)) return null;
    return {
      read: async (x, y, width, height) => {
        const values: number[] = [];
        for (let r = 0; r < height; r += 1)
          for (let c = 0; c < width; c += 1) values.push(tileY * 1000 + tileX * 100 + (y + r) * 4 + x + c);
        return values;
      },
    };
  };
  return { open, opened };
}

describe('readAcrossTiles', () => {
  it('stitches a window that crosses the border of four tiles', async () => {
    const { open } = fakeTiles();
    const got = await readAcrossTiles({ x: 3, y: 3, width: 2, height: 2 }, 4, open);
    // Last pixel of tile (0,0), first row/col of its neighbours.
    expect([...got]).toEqual([15, 100 + 12, 1000 + 3, 1100 + 0]);
  });

  it('reads a missing tile as no data and opens only the tiles it needs', async () => {
    const { open, opened } = fakeTiles(['1,0']);
    const got = await readAcrossTiles({ x: 2, y: 0, width: 4, height: 1 }, 4, open);
    expect([...got].slice(0, 2)).toEqual([2, 3]);
    expect(Number.isNaN(got[2])).toBe(true);
    expect(new Set(opened)).toEqual(new Set(['0,0', '1,0']));
  });
});
