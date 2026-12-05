import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import { JoinCodePanel } from '../../mission/JoinCodePanel';
import { RecentChanges, type RecentChangesProps } from './RecentChanges';
import styles from './MissionDetailsPage.module.css';

interface DetailsSideProps {
  mission: Mission;
  /** The mission control (the actions): first, and kept at every width. */
  control: ReactNode;
  changes: RecentChangesProps;
}

/** The column beside the details: the mission control, the join code and the recent changes (wireframe Cd05). */
export function DetailsSide({ mission, control, changes }: DetailsSideProps) {
  return (
    <div className={styles.side}>
      {control}
      <div className={styles.extras}>
        <JoinCodePanel mission={mission} />
      </div>
      <div className={styles.extras}>
        <RecentChanges {...changes} />
      </div>
    </div>
  );
}
