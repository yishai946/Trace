import { useMission } from '../../../mission/queries';
import { Button } from '../../Button';
import { useMapFocus } from '../../MissionMap/mapFocus';

/** Moves the map to the Rally Point, where a paused mission sends the searcher (UC-C15). */
export function RallyAction() {
  const rally = useMission().data?.rallyPoint.coordinates;
  const focus = useMapFocus((s) => s.focus);
  if (!rally) return null;
  return (
    <Button
      label="הצג את נקודת הכינוס"
      variant="primary"
      size="xl"
      block
      icon="flag"
      onPress={() => focus([rally[0], rally[1]])}
    />
  );
}
