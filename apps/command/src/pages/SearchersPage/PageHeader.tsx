import type { Participant } from '@trace/schemas';
import { countOf } from '../../plural';
import { SearcherToolbar } from './SearcherToolbar';
import type { SearcherList } from './useSearcherList';
import styles from './SearchersPage.module.css';

interface PageHeaderProps {
  /** Everyone the page lists before the search and the filters; `undefined` while loading. */
  inMission: readonly Participant[] | undefined;
  list: SearcherList;
  missionEnded: boolean;
}

function summary(inMission: readonly Participant[], shown: number, missionEnded: boolean): string {
  const total = inMission.length;
  if (shown < total) return `${shown} מתוך ${total} מחפשים`;
  if (missionEnded) return countOf(total, 'מחפש אחד השתתף', 'השתתפו');
  const waiting = inMission.filter((p) => p.status === 'available').length;
  return `${countOf(total, 'מחפש אחד במסע', 'במסע')}, ${countOf(waiting, 'אחד ממתין לשיבוץ', 'ממתינים לשיבוץ')}`;
}

/** The title and count, then the search, sort and filter. */
export function PageHeader({ inMission, list, missionEnded }: PageHeaderProps) {
  return (
    <div className={styles.section}>
      <h1 className={styles.title}>מאגר מחפשים</h1>
      {inMission && (
        <span className={styles.meta} role="status">
          {summary(inMission, list.visible?.length ?? 0, missionEnded)}
        </span>
      )}
      <SearcherToolbar list={list} />
    </div>
  );
}
