import type { Participant } from '@trace/schemas';
import { useState } from 'react';
import { Dialog, DialogTrigger, Input, Popover, SearchField } from 'react-aria-components';
import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import styles from './PolygonsPage.module.css';
import { LIST_LIMIT, matchesSearcher } from './searcherMatch';

/** Many searchers in one polygon: their count in the row, and a popover with a search and a shortened list. */
export function SearcherList({
  label,
  noun,
  searchers,
}: {
  label: string;
  /** What the count is of: `משובצים` or `מחפשים`. */
  noun: string;
  searchers: Participant[];
}) {
  const [query, setQuery] = useState('');
  const found = searchers.filter((p) => matchesSearcher(p, query));
  const shown = found.slice(0, LIST_LIMIT);
  return (
    <DialogTrigger onOpenChange={(open) => open && setQuery('')}>
      <Button aria-label={`${searchers.length} ${label}`}>
        {searchers.length} {noun}
      </Button>
      <Popover className={styles.popover} placement="bottom end">
        <Dialog className={styles.roster} aria-label={label}>
          <SearchField aria-label={`חיפוש ${noun}`} value={query} onChange={setQuery} className={styles.search}>
            <Input placeholder="שם או מספר" className={styles.searchInput} />
          </SearchField>
          {found.length === 0 ? (
            <p className={styles.meta}>לא נמצאו {noun}</p>
          ) : (
            <ul className={styles.rosterList} aria-label={label}>
              {shown.map((p) => (
                <li key={p.id} className={styles.rosterItem}>
                  <CallsignChip callsign={p.callsign} />
                  <span>{p.name}</span>
                </li>
              ))}
            </ul>
          )}
          {found.length > shown.length && (
            <p className={styles.meta}>{`ועוד ${found.length - shown.length}, צמצמו בחיפוש`}</p>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
