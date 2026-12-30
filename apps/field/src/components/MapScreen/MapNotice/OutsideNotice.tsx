import { wayToPolygon } from '@trace/geo';
import type { MissionPolygon } from '@trace/schemas';
import { useLiveFix } from '../../../location/useLiveFix';
import { wayBackText } from '../../../mission/routeGuidance/guidanceText';
import { useMapFocus } from '../../MissionMap/mapFocus';
import { NoticeCard } from './NoticeCard';

/** The searcher left their polygon (UC-S04): how far and which way it is, and "הצג" to see it on the map. */
export function OutsideNotice({ polygon }: { polygon: MissionPolygon | undefined }) {
  const position = useLiveFix()?.position;
  const focus = useMapFocus((s) => s.focus);
  const way = position && polygon ? wayToPolygon(position, polygon.geometry) : null;
  return (
    <NoticeCard
      tone="warning"
      icon="alert"
      title="יצאת מגבול הפוליגון"
      detail={wayBackText(way)}
      action={
        way && {
          label: 'הצג',
          accessibilityLabel: 'הצג על המפה את הנקודה הקרובה בגבול הפוליגון',
          onPress: () => focus(way.point),
        }
      }
    />
  );
}
