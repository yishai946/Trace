import type { PolygonScanRoutes } from '@trace/schemas';
import { Button } from '../../components/Button';
import styles from './ScanRoutesPanel.module.css';

interface ApprovedRoutesProps {
  /** The approved routes, or null while the polygon has none. */
  approved: PolygonScanRoutes | null;
  /** The commander may split: the mission is active and two searchers or more are assigned. */
  canSplit: boolean;
  /** The mission is active, but too few searchers are assigned. */
  needsSearchers: boolean;
  /** The approved routes are still loading, or failed to load. */
  loading: boolean;
  loadFailed: boolean;
  busy: boolean;
  onSplit: () => void;
}

const routesLabel = (count: number) => (count === 1 ? 'מסלול אחד' : `${count} מסלולים`);

/** What was approved, and the button that asks TRACE for a (new) split. */
export function ApprovedRoutes({
  approved,
  canSplit,
  needsSearchers,
  loading,
  loadFailed,
  busy,
  onSplit,
}: ApprovedRoutesProps) {
  if (loading) return <p className={styles.hint}>טוען מסלולים…</p>;
  return (
    <>
      {loadFailed && <p className={styles.hint}>לא הצלחנו לטעון את המסלולים שאושרו.</p>}
      {approved && (
        <p className={styles.hint}>
          {routesLabel(approved.routes.length)} נשלחו, מרווח {approved.spacingMeters} מ׳.
          {approved.stale && ' הגבול או השיבוץ השתנו מאז.'}
        </p>
      )}
      {needsSearchers && <p className={styles.hint}>אפשר לחלק למסלולים כשמשובצים לפחות שני מחפשים.</p>}
      {canSplit && (
        <Button variant="secondary" isDisabled={busy} onPress={onSplit}>
          {approved ? 'חלק מחדש' : 'חלק למסלולים'}
        </Button>
      )}
    </>
  );
}
