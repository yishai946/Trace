/**
 * The terrain layers imported from OpenStreetMap (ODbL), by the name of the table in the `terrain` schema.
 * Geometry is in ITM (EPSG:2039), so PostGIS distances are in metres.
 */
export const TERRAIN_TABLES = {
  road: 'roads',
  trail: 'trails',
  waterway: 'waterways',
  water: 'water',
  coastline: 'coastline',
  building: 'buildings',
} as const;

export type TerrainFeature = keyof typeof TERRAIN_TABLES;

export const TERRAIN_FEATURES: TerrainFeature[] = ['road', 'trail', 'waterway', 'water', 'coastline', 'building'];

/** Settlements and neighbourhoods, as points: they name search areas and take no part in the terrain of a cell. */
export const OSM_TABLES = { ...TERRAIN_TABLES, place: 'places' } as const;

export type OsmLayer = keyof typeof OSM_TABLES;

export const OSM_LAYERS: OsmLayer[] = [...TERRAIN_FEATURES, 'place'];

/** The columns each table has besides `geom`; the coastline has no kind. */
export function terrainColumns(feature: OsmLayer): string[] {
  return feature === 'coastline' ? ['osm_id', 'name'] : ['osm_id', 'kind', 'name'];
}

/** Shown wherever terrain data is shown (the ODbL requires credit). */
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';
