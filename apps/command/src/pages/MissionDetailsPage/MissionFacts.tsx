import type { Mission } from '@trace/schemas';
import { formatOpened, MISSION_STATUS_LABELS } from '../../mission/missionStatus';
import styles from './MissionDetailsPage.module.css';

interface MissionFactsProps {
  mission: Mission;
  commanderName: string;
  searcherCount: number;
}

const searchers = (count: number) => (count === 1 ? 'מחפש אחד' : `${count} מחפשים`);

/** The summary card: the mission's state, when it opened, who commands it and how many searchers are in the field. */
export function MissionFacts({ mission, commanderName, searcherCount }: MissionFactsProps) {
  const { label, tone } = MISSION_STATUS_LABELS[mission.status];
  return (
    <section className={styles.facts} aria-label="תקציר מסע">
      <dl className={styles.factsList}>
        <div>
          <dt>מצב</dt>
          <dd className={styles.state} data-tone={tone}>
            <span className={styles.stateDot} aria-hidden="true" />
            {label}
          </dd>
        </div>
        <div>
          <dt>נפתח</dt>
          <dd className={styles.num}>{formatOpened(mission.createdAt)}</dd>
        </div>
        <div>
          <dt>מנהל מסע</dt>
          <dd>{commanderName}</dd>
        </div>
        <div>
          <dt>מחפשים בשטח</dt>
          <dd>{searchers(searcherCount)}</dd>
        </div>
      </dl>
    </section>
  );
}
