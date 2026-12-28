import { useMapFocus } from '../../MissionMap/mapFocus';
import { useRouteGuidance } from '../../../mission/routeGuidance';
import { GuidanceView } from './GuidanceView';

/** What to do now along the route (#1032), from the phone's position and the saved route. */
export function Guidance({ lines }: { lines: [number, number][][] }) {
  const guidance = useRouteGuidance(lines);
  const focus = useMapFocus((s) => s.focus);
  return <GuidanceView guidance={guidance} onShowPoint={focus} />;
}
