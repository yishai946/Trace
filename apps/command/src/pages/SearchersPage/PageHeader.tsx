import type { Participant } from '@trace/schemas';
import { Button } from '../../components/Button';
import type { Selection } from '../../hooks/useSelection';
import { countOf } from '../../plural';
import { SearcherToolbar } from './SearcherToolbar';
import type { SearcherList } from './useSearcherList';
import styles from './SearchersPage.module.css';

interface PageHeaderProps {
  /** Everyone the page lists before the search and the filters; `undefined` while loading. */
  inMission: readonly Participant[] | undefined;
  list: SearcherList;
  missionEnded: boolean;
  /** Present while searchers can be marked for a smart assignment. */
  selection?: Selection;
  onSmartAssign?: (participantIds: ReadonlySet<string>) => void;
  smartReady: boolean;
}

function summary(inMission: readonly Participant[], shown: number, missionEnded: boolean): string {
  const total = inMission.length;
  if (shown < total) return `${shown} מתוך ${total} מחפשים`;
  if (missionEnded) return countOf(total, 'מחפש אחד השתתף', 'השתתפו');
  const waiting = inMission.filter((p) => p.status === 'available').length;
  return `${countOf(total, 'מחפש אחד במסע', 'במסע')}, ${countOf(waiting, 'אחד ממתין לשיבוץ', 'ממתינים לשיבוץ')}`;
}

/** The title and count, the action on the marked searchers, then the search, sort and filter. */
export function PageHeader({ inMission, list, missionEnded, selection, onSmartAssign, smartReady }: PageHeaderProps) {
  const marked = selection?.selected ?? [];
  return (
    <div className={styles.section}>
      <h1 className={styles.title}>מאגר מחפשים</h1>
      {inMission && (
        <span className={styles.meta} role="status">
          {summary(inMission, list.visible?.length ?? 0, missionEnded)}
        </span>
      )}
      {marked.length > 0 && (
        <Button variant="primary" size="sm" isDisabled={!smartReady} onPress={() => onSmartAssign?.(new Set(marked))}>
          שיבוץ חכם ({marked.length})
        </Button>
      )}
      <SearcherToolbar list={list} />
    </div>
  );
}
