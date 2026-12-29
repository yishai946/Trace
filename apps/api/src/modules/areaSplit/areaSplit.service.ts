import { boundsOf, hexCenter, probabilityCellArea, type LngLat, type LngLatPolygon } from '@trace/geo';
import type { AreaSplitRequest, AreaSplitResponse } from '@trace/schemas';
import type { Db } from '../../db';
import { loadedTerrainBox } from '../terrain';
import { latestMap } from '../probability/probability.read';
import { barrierEdgesOf } from './areaSplit.barriers';
import { withWording } from './areaSplit.wording';
import type { AreaDescriber } from './areaSplit.describe';
import { SNAP_LINES, SOFT_LINES, barrierLines, freeCells, readLevelCells, terrainOfCells } from './areaSplit.load';
import { proposeAreas } from './areaSplit.propose';
import { waveInputsOf, waveSizeOf } from './areaSplit.wave';

/** More cells than this are not split: the terrain read and the split would take too long on the small server. */
const MAX_CELLS = 40_000;

const EMPTY: AreaSplitResponse = {
  status: 'no_map',
  areas: [],
  leftOut: { inAreasSquareKm: 0, unsearchableSquareKm: 0 },
};

/** The box around cell centers, in longitude and latitude, a cell width wider on each side. */
function boxOf(origin: LngLat, size: number, cells: readonly { q: number; r: number }[]) {
  const centers = cells.map((cell) => hexCenter(origin, cell, size));
  const pad = (size * 2) / 111_195;
  const [west, south, east, north] = boundsOf({ type: 'MultiPoint', coordinates: centers });
  return [west - pad, south - pad, east + pad, north + pad] satisfies [number, number, number, number];
}

/** What is added to the proposed areas beyond their numbers. */
interface SplitWording {
  describer?: AreaDescriber | undefined;
  namePlaces?: (polygons: LngLatPolygon[]) => Promise<(string | null)[]>;
}

/**
 * The proposed split of a mission's level into search areas (decision 134). It reads the latest probability map, the
 * terrain and the barriers, and saves nothing: the commander edits the proposal and approves it area by area (UC-C06).
 */
export async function proposeSplit(
  db: Db,
  missionId: string,
  request: AreaSplitRequest,
  { describer, namePlaces }: SplitWording = {},
): Promise<AreaSplitResponse> {
  const map = await latestMap(db, missionId, 'ready');
  if (!map) return EMPTY;
  const line = map.containment.find((item) => item.level === request.level);
  if (!line || line.minProbability === null) return { ...EMPTY, status: 'level_unavailable' };
  const origin: LngLat = [map.originLng, map.originLat];
  const size = map.cellSizeMeters;
  const level = await readLevelCells(db, map.id, line.minProbability, MAX_CELLS + 1);
  if (level.length > MAX_CELLS) return { ...EMPTY, status: 'too_large' };
  const { free, held, areas: existing } = await freeCells(db, missionId, { origin, size }, level);
  if (free.length === 0) {
    const inAreasSquareKm = Math.round((held * probabilityCellArea(size)) / 1000) / 1000;
    return { status: 'ready', areas: [], leftOut: { inAreasSquareKm, unsearchableSquareKm: 0 } };
  }
  const waveBasis = await waveInputsOf(db, missionId);
  const box = boxOf(origin, size, free);
  const loaded = await loadedTerrainBox(db, missionId);
  const [cells, lines, borders, snapLines] = await Promise.all([
    terrainOfCells(db, { origin, size, loaded }, free),
    barrierLines(db, box),
    barrierLines(db, box, SOFT_LINES),
    barrierLines(db, box, SNAP_LINES),
  ]);
  const proposal = proposeAreas({
    origin,
    cellSizeMeters: size,
    cells,
    barriers: barrierEdgesOf(lines, origin, size),
    borders: barrierEdgesOf(borders, origin, size),
    snapLines,
    held: existing,
    waveSize: waveSizeOf(waveBasis, request.more),
    waveBasis,
    maxMinutes: request.maxMinutes,
    teams: request.teams,
    inAreasCells: held,
  });
  const [worded, places] = await Promise.all([
    describer ? withWording(proposal, describer) : proposal,
    namePlaces?.(proposal.areas.map((area) => area.polygon)),
  ]);
  return {
    ...worded,
    areas: worded.areas.map((area, i) => {
      const place = places?.[i];
      return place ? { ...area, place } : area;
    }),
  };
}
