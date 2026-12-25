import type { LngLat } from '@trace/geo';
import type { Feature, FeatureCollection } from 'geojson';
import type { MapCoverage, MapGrid } from '.';

const collection = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features });

const cellFeature = (ring: LngLat[], properties: Record<string, unknown>): Feature => ({
  type: 'Feature',
  geometry: { type: 'Polygon', coordinates: [ring] },
  properties,
});

/** The covered cells, one by one, each with its polygon's status and how many searchers passed through. */
export function coverageFeatures(coverage: readonly MapCoverage[]): FeatureCollection {
  return collection(
    coverage.flatMap((c) =>
      c.cells.map((cell) =>
        cellFeature(cell.ring, { polygonId: c.polygonId, status: c.status, visitors: cell.visitors }),
      ),
    ),
  );
}

/** The covered cells merged into coarse ones, for the map zoomed out. */
export function coarseCoverageFeatures(coverage: readonly MapCoverage[]): FeatureCollection {
  return collection(
    coverage.flatMap((c) =>
      (c.coarse ?? []).map((cell) =>
        cellFeature(cell.ring, {
          polygonId: c.polygonId,
          status: c.status,
          visitors: cell.visitors,
          share: cell.share ?? 1,
        }),
      ),
    ),
  );
}

/** The cells one searcher covered, as one outlined shape. */
export function focusFeatures(focus: readonly LngLat[][] = []): FeatureCollection {
  const geometry = { type: 'MultiPolygon' as const, coordinates: focus.map((ring) => [ring]) };
  return collection(focus.length === 0 ? [] : [{ type: 'Feature', geometry, properties: {} }]);
}

/** The hex grid of each polygon. */
export function gridFeatures(grid: readonly MapGrid[]): FeatureCollection {
  return collection(
    grid.map((g): Feature => ({
      type: 'Feature',
      geometry: { type: 'MultiPolygon', coordinates: g.rings.map((ring) => [ring]) },
      properties: { polygonId: g.polygonId },
    })),
  );
}
