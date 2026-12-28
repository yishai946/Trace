import { israelDayRange } from '@trace/domain';
import type { AdminMissionsQuery } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { ListState } from '../../components/ListState';
import { useAdminMissions } from '../adminQueries';
import { AdminMissionTable } from './AdminMissionTable';
import { MissionFilters, type Filters } from './MissionFilters';
import styles from './AdminMissionsPage.module.css';

const PAGE = 25;

const toQuery = ({ status, commanderId, from, to }: Filters, offset: number): Partial<AdminMissionsQuery> => ({
  status: status || undefined,
  commanderId: commanderId || undefined,
  ...israelDayRange(from, to),
  limit: PAGE,
  offset,
});

/**
 * Every mission of every commander (UC-C30): who runs it, its state, times, searchers, coverage and LKP. View only,
 * except handing a mission that has not ended to another commander (decision 122).
 */
export function AdminMissionsPage({ canCreate, onNew }: { canCreate: boolean; onNew: () => void }) {
  const [filters, setFilters] = useState<Filters>({ status: '', commanderId: '', from: '', to: '' });
  const [offset, setOffset] = useState(0);
  const missions = useAdminMissions(toQuery(filters, offset));
  const total = missions.data?.total ?? 0;
  return (
    <section className={styles.page} aria-label="כל המסעות">
      <div className={styles.head}>
        <h1 className={styles.title}>כל המסעות</h1>
        <Button variant="primary" onPress={onNew} isDisabled={!canCreate}>
          מסע חדש
        </Button>
      </div>
      <MissionFilters
        filters={filters}
        onChange={(next) => {
          setFilters(next);
          setOffset(0);
        }}
      />
      <ListState
        items={missions.data?.items}
        loadFailed={missions.isError}
        onRetry={() => void missions.refetch()}
        className={styles.notice}
        text={{ failed: 'לא ניתן לטעון מסעות מהשרת.', loading: 'טוען מסעות…', empty: 'אין מסעות שמתאימים לסינון.' }}
      >
        {(items) => (
          <>
            <AdminMissionTable missions={items} online={canCreate} />
            <p className={styles.pager}>
              {offset + 1}–{offset + items.length} מתוך {total}
              <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>
                הקודם
              </button>
              <button type="button" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>
                הבא
              </button>
            </p>
          </>
        )}
      </ListState>
    </section>
  );
}
