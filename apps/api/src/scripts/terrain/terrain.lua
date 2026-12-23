-- osm2pgsql flex style for `pnpm terrain:import`: sorts OpenStreetMap ways and areas into the terrain tables.
-- Data © OpenStreetMap contributors, ODbL. The tables are created in the schema named by TERRAIN_SCHEMA and copied
-- into `terrain` by the import script, so a failed import never leaves half a map.
local schema = os.getenv('TERRAIN_SCHEMA') or 'terrain_import'
-- osm2pgsql writes WGS84 and the import script moves it to ITM inside PostGIS (replace.ts), so the coordinates come
-- from the same PROJ as the distance queries: the PROJ build of osm2pgsql differs between versions and shifted the data by metres.
local WGS84 = 4326

local function lines(name, with_kind)
  local columns = {}
  if with_kind then columns[#columns + 1] = { column = 'kind', type = 'text', not_null = true } end
  columns[#columns + 1] = { column = 'name', type = 'text' }
  columns[#columns + 1] = { column = 'geom', type = 'linestring', projection = WGS84, not_null = true }
  return osm2pgsql.define_table({
    name = name, schema = schema, ids = { type = 'way', id_column = 'osm_id' }, columns = columns,
  })
end

local function areas(name)
  return osm2pgsql.define_table({
    name = name, schema = schema, ids = { type = 'area', id_column = 'osm_id' },
    columns = {
      { column = 'kind', type = 'text', not_null = true },
      { column = 'name', type = 'text' },
      { column = 'geom', type = 'multipolygon', projection = WGS84, not_null = true },
    },
  })
end

local tables = {
  roads = lines('roads', true),
  trails = lines('trails', true),
  waterways = lines('waterways', true),
  coastline = lines('coastline', false),
  water = areas('water'),
  buildings = areas('buildings'),
}

local function set(...)
  local result = {}
  for _, value in ipairs({ ... }) do result[value] = true end
  return result
end

local ROAD = set('motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary',
  'secondary_link', 'tertiary', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'service')
local TRAIL = set('track', 'path', 'footway', 'bridleway', 'cycleway', 'steps')
local WATERWAY = set('stream', 'river', 'drain', 'canal', 'ditch', 'wadi')

local function water_kind(tags)
  if tags.natural == 'water' or tags.natural == 'bay' then return tags.natural end
  if tags.landuse == 'reservoir' then return 'reservoir' end
  return nil
end

local function building_kind(tags)
  if tags.building and tags.building ~= 'no' then return tags.building end
  return nil
end

function osm2pgsql.process_way(object)
  local tags = object.tags
  if tags.natural == 'coastline' then
    tables.coastline:insert({ name = tags.name, geom = object:as_linestring() })
  elseif ROAD[tags.highway] then
    tables.roads:insert({ kind = tags.highway, name = tags.name, geom = object:as_linestring() })
  elseif TRAIL[tags.highway] then
    tables.trails:insert({ kind = tags.highway, name = tags.name, geom = object:as_linestring() })
  elseif WATERWAY[tags.waterway] then
    tables.waterways:insert({ kind = tags.waterway, name = tags.name, geom = object:as_linestring() })
  end
  if object.is_closed then
    local water = water_kind(tags)
    if water then tables.water:insert({ kind = water, name = tags.name, geom = object:as_multipolygon() }) end
    local building = building_kind(tags)
    if building then tables.buildings:insert({ kind = building, name = tags.name, geom = object:as_multipolygon() }) end
  end
end

function osm2pgsql.process_relation(object)
  if object.tags.type ~= 'multipolygon' then return end
  local water = water_kind(object.tags)
  if water then tables.water:insert({ kind = water, name = object.tags.name, geom = object:as_multipolygon() }) end
  local building = building_kind(object.tags)
  if building then tables.buildings:insert({ kind = building, name = object.tags.name, geom = object:as_multipolygon() }) end
end
