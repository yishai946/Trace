import type { ScanRoutesProposal } from '@trace/schemas';
import styles from './ScanRoutesPanel.module.css';

/** Below this share the notice stays quiet: the terrain samples are too coarse to tell. */
const MIN_SHARE = 0.01;

const percent = (share: number) => `${Math.max(1, Math.round(share * 100))}%`;

/**
 * What the commander must know about the ground under a proposal (#974): a part that gets no route because it is
 * water or too steep, which is not counted as searched, and a part with no terrain data, where nothing was checked.
 */
export function TerrainNotice({
  draft,
}: {
  draft: Pick<ScanRoutesProposal, 'blockedShare' | 'unknownShare' | 'coveredShare'>;
}) {
  const { blockedShare, unknownShare, coveredShare } = draft;
  return (
    <>
      {coveredShare >= MIN_SHARE && (
        <p className={styles.warning} role="status">
          {percent(coveredShare)} מהפוליגון כבר נסרקו ולא נכללים במסלולים.
        </p>
      )}
      {blockedShare >= MIN_SHARE && (
        <p className={styles.warning} role="status">
          {percent(blockedShare)} מהפוליגון (מים או שיפוע מעל 30°, הערכה שלנו) לא קיבל מסלול ולא ייספר כנסרק.
        </p>
      )}
      {unknownShare >= MIN_SHARE && (
        <p className={styles.warning} role="status">
          {unknownShare >= 1 ? 'אין נתוני שטח לפוליגון' : `אין נתוני שטח ל־${percent(unknownShare)} מהפוליגון`}: המסלול
          לא נבדק שם מול מים ושיפוע. בדקו אותו על המפה לפני האישור.
        </p>
      )}
    </>
  );
}
