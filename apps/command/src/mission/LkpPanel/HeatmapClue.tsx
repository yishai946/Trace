import type { Sighting } from '@trace/schemas';
import { Button } from '../../components/Button';
import styles from './LkpPanel.module.css';

interface HeatmapClueProps {
  sighting: Sighting;
  /** The mission accepts changes. */
  writable: boolean;
  disabled: boolean;
  onIncludeInHeatmap: (sightingId: string, included: boolean) => void;
}

/**
 * Whether the sighting is a clue in the heat map, and the button that changes it (UC-C29). The sighting that became the
 * last-seen point is not a clue: the map is calculated from it. The commander picks no numbers: the strength comes from
 * the kind of report and is our own estimate, which the line under the badge says.
 */
export function HeatmapClue({ sighting, writable, disabled, onIncludeInHeatmap }: HeatmapClueProps) {
  if (sighting.lkpDecision === 'accepted') return null;
  const included = sighting.inHeatmap;
  return (
    <div className={styles.clue} data-included={included ? '' : undefined}>
      {included && (
        <p className={styles.meta}>
          <span className={styles.badge} data-tone="accent">
            במפת החום
          </span>{' '}
          העוצמה לפי סוג הדיווח (הערכה שלנו)
        </p>
      )}
      {writable && (
        <Button
          size="sm"
          isDisabled={disabled}
          aria-pressed={included}
          aria-label={`${included ? 'הסר ממפת החום' : 'הכלל במפת החום'}, תצפית ${sighting.number}`}
          onPress={() => onIncludeInHeatmap(sighting.id, !included)}
        >
          {included ? 'הסר ממפת החום' : 'הכלל במפת החום'}
        </Button>
      )}
    </div>
  );
}
