import { useState } from 'react';
import type { MissionPolygon } from '@trace/schemas';
import { Button } from '../../components/Button';
import { dismissNextWave, readWave } from '../../mission/waveRecord';
import styles from '../App.module.css';

/** From this many free areas down the next wave is offered; with more, searchers still have somewhere to go. */
const FEW_FREE_AREAS = 1;

interface NextWaveNoticeProps {
  missionId: string;
  polygons: readonly MissionPolygon[];
  /** Whether the commander can add areas now: a live mission, a connection and a probability map. */
  canPropose: boolean;
  onPropose: () => void;
}

/**
 * "Few areas are free": once searchers take the areas of a wave, the next one is offered; nothing is saved by it. Areas
 * drawn by hand never bring the offer.
 */
export function NextWaveNotice({ missionId, polygons, canPropose, onPropose }: NextWaveNoticeProps) {
  const [wave, setWave] = useState(() => readWave(missionId));
  if (!canPropose || !wave || wave.dismissed) return null;
  const taken = polygons.some((polygon) => wave.ids.includes(polygon.id) && polygon.status !== 'unassigned');
  const free = polygons.filter((polygon) => polygon.status === 'unassigned').length;
  if (!taken || free > FEW_FREE_AREAS) return null;
  const dismiss = () => {
    dismissNextWave(missionId);
    setWave({ ...wave, dismissed: true });
  };
  return (
    <div role="status" className={styles.notice}>
      נשארו מעט אזורים פנויים.{' '}
      <Button variant="primary" size="sm" onPress={onPropose}>
        הצע עוד אזורים
      </Button>{' '}
      <Button variant="secondary" size="sm" onPress={dismiss}>
        לא עכשיו
      </Button>
    </div>
  );
}
