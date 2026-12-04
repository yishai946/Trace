import { usePendingReports } from '../../reports/usePendingReports';
import { Badge } from '../Badge';

/**
 * "ממתין לשליחה" (UC-F09): the reports of this mission that wait on the phone for a connection, and for a few seconds
 * after they were sent, that they reached the commander. Nothing otherwise.
 */
export function PendingReports({ missionId }: { missionId: string | null }) {
  const { count, sentCount } = usePendingReports(missionId);
  if (count > 0) {
    return <Badge tone="warn" dot label={count === 1 ? 'דיווח ממתין לשליחה' : `${count} דיווחים ממתינים לשליחה`} />;
  }
  if (sentCount === 0) return null;
  return (
    <Badge
      tone="neutral"
      dot
      label={sentCount === 1 ? 'הדיווח שהמתין נשלח למנהל' : `${sentCount} דיווחים שהמתינו נשלחו למנהל`}
    />
  );
}
