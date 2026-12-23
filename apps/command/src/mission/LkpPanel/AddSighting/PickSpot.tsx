import { Button } from '../../../components/Button';
import styles from './AddSighting.module.css';

interface PickSpotProps {
  /** The commander already has a spot and is changing it: they can go back to the form without picking. */
  hasSpot: boolean;
  onBack: () => void;
  onCancel: () => void;
}

/** The bar that stands in for the dialog while the commander clicks the spot of the sighting on the map. */
export function PickSpot({ hasSpot, onBack, onCancel }: PickSpotProps) {
  return (
    <div className={styles.pick} role="status">
      <span className={styles.pickText}>
        <b>לחצו על המפה במקום התצפית</b>
        <span className={styles.hint}>הסמן יופיע במקום שבחרתם.</span>
      </span>
      {hasSpot && (
        <Button size="sm" variant="primary" onPress={onBack}>
          חזרה לטופס
        </Button>
      )}
      <Button size="sm" onPress={onCancel}>
        בטל
      </Button>
    </div>
  );
}
