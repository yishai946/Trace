import type { MissionPolygon } from '@trace/schemas';
import { Checkbox } from '../../components/Checkbox';
import type { Selection } from './useSelection';

export function SelectBox({ polygon, selection }: { polygon: MissionPolygon; selection: Selection }) {
  return (
    <Checkbox
      aria-label={`בחירת ${polygon.name}`}
      isSelected={selection.has(polygon.id)}
      onChange={(on) => selection.toggle(polygon.id, on)}
    >
      {null}
    </Checkbox>
  );
}
