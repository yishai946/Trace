import { Button } from '../../components/Button';
import styles from './SearcherPanel.module.css';

interface CoveredAreaProps {
  /** In square meters; null while it loads (decision 103). */
  squareMeters: number | null;
  failed: boolean;
  onRetry: () => void;
}

/** `3.8 דונם` from a dunam (1,000 m²) up, else whole square meters. */
const areaLabel = (squareMeters: number) =>
  squareMeters >= 1000 ? `${(squareMeters / 1000).toFixed(1)} דונם` : `${Math.round(squareMeters)} מ״ר`;

/** The area the searcher covered, or why it is not shown yet. */
export function CoveredArea({ squareMeters, failed, onRetry }: CoveredAreaProps) {
  if (failed) {
    return (
      <>
        <span className={styles.warn}>לא נטען</span>{' '}
        <Button variant="secondary" onPress={onRetry}>
          נסה שוב
        </Button>
      </>
    );
  }
  if (squareMeters === null) return 'טוען…';
  return squareMeters === 0 ? 'אין עדיין' : areaLabel(squareMeters);
}
