import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import { JoinCodePanel } from '../../mission/JoinCodePanel';
import { RecentChanges, type RecentChangesProps } from './RecentChanges';
import styles from './MissionDetailsPage.module.css';

interface DetailsSideProps {
  mission: Mission;
  /** The mission control (the actions): first, and kept at every width. */
  control: ReactNode;
  /** The rally point card (UC-C05), below the control. */
  rally?: ReactNode;
  changes: RecentChangesProps;
}

/** The side panel: the mission control, the rally point, a compact join code and the recent changes, in view without scrolling. */
export function DetailsSide({ mission, control, rally, changes }: DetailsSideProps) {
  return (
    <aside className={styles.side} aria-label="לוח צד">
      {control}
      {rally}
      <JoinCodePanel mission={mission} compact />
      <RecentChanges {...changes} />
    </aside>
  );
}
