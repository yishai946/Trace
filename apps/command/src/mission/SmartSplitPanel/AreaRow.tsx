import type { AreaSplitArea } from '@trace/schemas';
import { Button } from '../../components/Button';
import { Checkbox } from '../../components/Checkbox';
import { percentOf } from '../../map/probability/percent';
import { compassName, distanceName, durationName } from '../smartSplit/describeArea';
import styles from './SmartSplitPanel.module.css';

const squareKm = (value: number) => `${value < 10 ? value.toFixed(1) : Math.round(value)} קמ״ר`;

/** One proposed area: its place in the order, what it holds, how long it takes, where it lies, and a way to drop it. */
interface AreaRowProps {
  area: AreaSplitArea;
  picked: boolean;
  onPick: () => void;
  onRemove: () => void;
  onEdit: () => void;
}

export function AreaRow({ area, picked, onPick, onEdit, onRemove }: AreaRowProps) {
  return (
    <li className={styles.row}>
      <Checkbox aria-label={`בחר אזור ${area.priority} לאיחוד`} isSelected={picked} onChange={onPick}>
        {null}
      </Checkbox>
      <span className={styles.rank} aria-label={`עדיפות ${area.priority}`}>
        {area.priority}
      </span>
      <span className={styles.facts}>
        {area.place && <strong>{area.place}</strong>}
        {area.reason && <span className={styles.meta}>{area.reason}</span>}
        {squareKm(area.squareKm)} · {percentOf(area.poa)} · {durationName(area.minutes)}
        <span className={styles.meta}>
          {compassName(area.bearingDegrees)}, {distanceName(area.distanceMeters)}
          {area.steepShare >= 0.3 && ' · תלול'}
          {area.oversized && ' · ארוך מהמבוקש'}
          {area.unmappedShare > 0 && ' · חסרים נתוני שטח'}
        </span>
      </span>
      <Button variant="secondary" size="sm" onPress={onEdit} aria-label={`ערוך גבול אזור ${area.priority}`}>
        גבול
      </Button>
      <Button variant="secondary" size="sm" onPress={onRemove} aria-label={`הסר אזור ${area.priority}`}>
        הסר
      </Button>
    </li>
  );
}
