import { useState } from 'react';
import type { MissionPolygon } from '@trace/schemas';
import { Button } from '../../components/Button';
import styles from '../App.module.css';

/** From this many free areas down the next wave is offered; with more, searchers still have somewhere to go. */
const FEW_FREE_AREAS = 1;

interface NextWaveNoticeProps {
  polygons: readonly MissionPolygon[];
  /** Whether the commander can add areas now: a live mission, a connection and a probability map. */
  canPropose: boolean;
  onPropose: () => void;
}

/** "Few areas are free": once the areas of the first wave are taken, the next wave is offered; nothing is saved by it. */
export function NextWaveNotice({ polygons, canPropose, onPropose }: NextWaveNoticeProps) {
  const [dismissed, setDismissed] = useState(false);
  const free = polygons.filter((polygon) => polygon.status === 'unassigned').length;
  if (!canPropose || dismissed || polygons.length === 0 || free > FEW_FREE_AREAS) return null;
  return (
    <div role="status" className={styles.notice}>
      נשארו מעט אזורים פנויים.{' '}
      <Button variant="primary" size="sm" onPress={onPropose}>
        הצע עוד אזורים
      </Button>{' '}
      <Button variant="secondary" size="sm" onPress={() => setDismissed(true)}>
        לא עכשיו
      </Button>
    </div>
  );
}
