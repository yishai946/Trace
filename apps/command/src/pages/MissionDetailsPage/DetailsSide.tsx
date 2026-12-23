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

/** The column beside the details: the mission control, the rally point, the join code and the recent changes (wireframe Cd05). */
export function DetailsSide({ mission, control, rally, changes }: DetailsSideProps) {
  return (
    <div className={styles.side}>
      {control}
      {rally}
      <JoinCodePanel mission={mission} />
      <RecentChanges {...changes} />
    </div>
  );
}
