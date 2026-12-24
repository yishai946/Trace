import type { PointGeometry } from '@trace/schemas';
import { Button } from '../../components/Button';
import styles from './LkpPanel.module.css';
import { coordinates } from './lkpText';

interface CoordinatesButtonProps {
  point: PointGeometry;
  /** What the point is, for the button's name. */
  what: string;
  onPress: () => void;
}

/** A point's coordinates, which show it on the map: the keyboard way in, beside a click on the row or card. */
export function CoordinatesButton({ point, what, onPress }: CoordinatesButtonProps) {
  return (
    <Button
      size="sm"
      className={styles.coordinates}
      aria-label={`הצג במפה: ${what}, ${coordinates(point)}`}
      onPress={onPress}
    >
      <span className={styles.num} dir="ltr">
        {coordinates(point)}
      </span>
    </Button>
  );
}
