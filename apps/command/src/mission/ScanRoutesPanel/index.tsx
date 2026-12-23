import type { Participant, PolygonScanRoutes, ScanRoutesProposal } from '@trace/schemas';
import { ApprovedRoutes } from './ApprovedRoutes';
import { ScanRouteDraft } from './ScanRouteDraft';
import styles from './ScanRoutesPanel.module.css';
import { useFocusOnChange } from './useFocusOnChange';

/** The approved routes, the proposal under review and what the commander can do with them. */
export interface ScanRoutesPlan {
  saved: PolygonScanRoutes | undefined;
  loading: boolean;
  loadFailed: boolean;
  draft: ScanRoutesProposal | null;
  busy: boolean;
  error: string | null;
  /** Without a spacing the land cover decides it. */
  propose: (spacingMeters?: number) => void;
  swap: (index: number, other: number) => void;
  approve: () => void;
  cancel: () => void;
}

interface ScanRoutesPanelProps {
  plan: ScanRoutesPlan;
  /** The searchers assigned to the polygon. */
  assigned: Participant[];
  /** False when the mission is not active: only the approved routes show. */
  canEdit: boolean;
}

/** The Inspector's scan routes (#605): split the polygon into a route per searcher, review, swap and approve. */
export function ScanRoutesPanel({ plan, assigned, canEdit }: ScanRoutesPanelProps) {
  const { saved, draft, busy, error } = plan;
  const approved = saved?.approvedAt ? saved : null;
  const canSplit = canEdit && assigned.length >= 2;
  const reviewing = !!draft && canEdit;
  const titleRef = useFocusOnChange<HTMLHeadingElement>(reviewing);

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <h2 ref={titleRef} tabIndex={-1} className={styles.title}>
          מסלולי סריקה
        </h2>
        {approved?.stale && !draft && <span className={styles.badge}>לא עדכני</span>}
      </div>
      {draft && reviewing ? (
        <ScanRouteDraft
          draft={draft}
          assigned={assigned}
          busy={busy}
          onPropose={plan.propose}
          onSwap={plan.swap}
          onApprove={plan.approve}
          onCancel={plan.cancel}
        />
      ) : (
        <ApprovedRoutes
          approved={approved}
          canSplit={canSplit}
          needsSearchers={canEdit && !canSplit}
          loading={plan.loading}
          loadFailed={plan.loadFailed}
          busy={busy}
          onSplit={() => plan.propose()}
        />
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
