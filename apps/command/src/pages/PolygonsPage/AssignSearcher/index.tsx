import type { MissionPolygon, Participant } from '@trace/schemas';
import { useState } from 'react';
import { Dialog, DialogTrigger, Input, Popover, SearchField } from 'react-aria-components';
import { Button } from '../../../components/Button';
import { PlusIcon } from '../../../components/icons';
import { Tip } from '../../../components/Tip';
import type { AssignmentAdvice } from '../../../mission/assignmentAdvice';
import { LIST_LIMIT, matchesSearcher } from '../searcherMatch';
import { assignOptions } from './options';
import { OptionRow } from './OptionRow';
import styles from './AssignSearcher.module.css';

/** What assigning from an area's row needs; missing once the mission ended. */
export interface AreaAssignment {
  /** Missing without a connection, or while an assignment is being saved: the button waits. */
  onAssign?: (participantId: string, polygonId: string) => void;
  participants: readonly Participant[];
  polygons: readonly MissionPolygon[];
  /** Sorts the waiting searchers by how they suit the area, and says why (UC-C26). */
  advice?: AssignmentAdvice;
}

/** The "+" beside an area's searchers: a searchable list of who can be assigned or moved to it. */
export function AssignSearcher({ polygon, assignment }: { polygon: MissionPolygon; assignment: AreaAssignment }) {
  const [query, setQuery] = useState('');
  const { onAssign, participants, polygons, advice } = assignment;
  const label = `שבץ מחפש ל${polygon.name}`;
  return (
    <DialogTrigger onOpenChange={(open) => open && setQuery('')}>
      <Tip label="שבץ מחפש">
        <Button variant="icon" aria-label={label} isDisabled={!onAssign}>
          <PlusIcon />
        </Button>
      </Tip>
      <Popover className={styles.popover} placement="bottom end">
        <Dialog className={styles.dialog} aria-label={label}>
          {({ close }) => {
            const options = assignOptions(polygon.id, participants, polygons, advice);
            const found = options.filter((option) => matchesSearcher(option.participant, query));
            const shown = found.slice(0, LIST_LIMIT);
            return (
              <>
                <SearchField aria-label="חיפוש מחפשים" value={query} onChange={setQuery} autoFocus>
                  <Input placeholder="שם או מספר" className={styles.search} />
                </SearchField>
                {polygon.status === 'completed' && <p className={styles.note}>שיבוץ יחזיר את האזור לפעיל.</p>}
                {found.length === 0 ? (
                  <p className={styles.note}>{options.length === 0 ? 'אין מחפשים לשיבוץ.' : 'לא נמצאו מחפשים'}</p>
                ) : (
                  <ul className={styles.list} aria-label={label}>
                    {shown.map((option) => (
                      <OptionRow
                        key={option.participant.id}
                        option={option}
                        onPick={() => {
                          close();
                          onAssign?.(option.participant.id, polygon.id);
                        }}
                      />
                    ))}
                  </ul>
                )}
                {found.length > shown.length && (
                  <p className={styles.note}>{`ועוד ${found.length - shown.length}, צמצמו בחיפוש`}</p>
                )}
              </>
            );
          }}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
