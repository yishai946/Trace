import type { MissionView } from '../../mission/MissionNav';

/** Every view of an open mission; the map is the mission's own address. */
const VIEWS = [
  'map',
  'polygons',
  'searchers',
  'reports',
  'sightings',
  'messages',
  'sos',
  'timeline',
  'control',
  'details',
  'join',
  'notifications',
  'more',
] as const satisfies readonly MissionView[];

export interface ConsoleRoute {
  /** Null on the mission list. */
  missionId: string | null;
  view: MissionView;
}

/** `/` is the mission list, `/missions/<id>` the mission's map and `/missions/<id>/<view>` its other views. */
export function parseConsolePath(pathname: string): ConsoleRoute {
  const [root, missionId, view] = pathname.split('/').filter(Boolean);
  if (root !== 'missions' || !missionId) return { missionId: null, view: 'map' };
  // Ids are plain text: a mangled link stays as it is and names no mission.
  return { missionId, view: VIEWS.find((v) => v === view) ?? 'map' };
}

export function consolePath({ missionId, view }: ConsoleRoute): string {
  if (!missionId) return '/';
  const mission = `/missions/${missionId}`;
  return view === 'map' ? mission : `${mission}/${view}`;
}
