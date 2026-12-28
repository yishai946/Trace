import { Button } from '../../components/Button';
import { ZONE_LEVELS, type useSmartSplit, type ZoneLevel } from '../smartSplit';
import styles from './SmartSplitPanel.module.css';
import { percentName } from './ZoneChoice';

interface WaveSummaryProps {
  split: ReturnType<typeof useSmartSplit>;
  level: ZoneLevel;
  onLevel: (level: ZoneLevel) => void;
}

/**
 * What the proposal is a wave of: how many of the areas of the zone it holds, how much of the probability they cover,
 * and the way to ask for more, or to widen the zone when nothing is left to propose in it.
 */
export function WaveSummary({ split, level, onLevel }: WaveSummaryProps) {
  const { response } = split;
  const wave = response?.wave;
  if (response?.status !== 'ready' || split.loading) return null;
  const wider = ZONE_LEVELS.find((next) => next > level);
  if (response.areas.length === 0 && wave && wave.size === 0 && wave.total > 0) {
    return (
      <p className={styles.note}>
        יש כבר {wave.freeAreas} אזורים פנויים, מספיק למחפשים שבמסע.{' '}
        <Button variant="secondary" size="sm" onPress={split.askMore}>
          הצע עוד אזורים
        </Button>
      </p>
    );
  }
  if (response.areas.length === 0) {
    return (
      <p className={styles.note}>
        אין עוד אזורים להציע ב־{percentName(level)}.{' '}
        {wider && (
          <Button variant="secondary" size="sm" onPress={() => onLevel(wider)}>
            הרחבה ל־{percentName(wider)}
          </Button>
        )}
      </p>
    );
  }
  if (!wave) return null;
  const inZone = wave.poaInWave + wave.poaLeft;
  const shareOfZone = inZone > 0 ? Math.round((wave.poaInWave / inZone) * 100) : 0;
  const rest = wave.total - response.areas.length;
  return (
    <p className={styles.note}>
      גל של {response.areas.length} אזורים מתוך {wave.total} ב־{percentName(level)}: כ־{percentName(wave.poaInWave)}{' '}
      מכלל ההסתברות, {shareOfZone}% מהאזור שנבחר. השאר נשאר במפת החום.{' '}
      {rest > 0 && (
        <Button variant="secondary" size="sm" onPress={split.askMore}>
          הצע עוד אזורים
        </Button>
      )}
    </p>
  );
}
