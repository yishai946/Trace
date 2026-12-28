import { Button } from '../../components/Button';
import { ZONE_LEVELS, type ZoneLevel } from '../smartSplit';
import styles from './SmartSplitPanel.module.css';

/** The zones the commander can search in now: 25%, 50% or 75% of the probability (the widest, 95%, comes by widening). */
const CHOICES = ZONE_LEVELS.filter((level) => level < 0.9);

export const percentName = (level: number) => `${Math.round(level * 100)}%`;

interface ZoneChoiceProps {
  level: ZoneLevel;
  onLevel: (level: ZoneLevel) => void;
}

/** Which zone of the probability map to search now: the areas of the split lie only inside it. */
export function ZoneChoice({ level, onLevel }: ZoneChoiceProps) {
  return (
    <div role="group" aria-label="האזור לחיפוש עכשיו" className={styles.zones}>
      <span className={styles.meta}>לחפש עכשיו ב־</span>
      {CHOICES.map((choice) => (
        <Button
          key={choice}
          variant={choice === level ? 'primary' : 'secondary'}
          size="sm"
          aria-pressed={choice === level}
          onPress={() => onLevel(choice)}
        >
          {percentName(choice)}
        </Button>
      ))}
    </div>
  );
}
