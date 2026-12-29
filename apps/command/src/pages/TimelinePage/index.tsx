import type { Sos, TimelineEvent } from '@trace/schemas';
import { useState } from 'react';
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components';
import { chooseFirst } from '../../choose';
import { useChoiceParam } from '../../navigation/queryParams';
import { countOf as countWithNoun } from '../../plural';
import styles from './TimelinePage.module.css';
import { Button } from '../../components/Button';
import {
  CATEGORY_OF,
  TIMELINE_CATEGORIES,
  formatEventTime,
  spansDays,
  type EventDestination,
  type TimelineCategory,
} from '../../mission/timelineEvent';
import { EventRow } from './EventRow';
import { ListState } from '../../components/ListState';
import type { Connection } from '../../components/ConnectionStatus';
import { TimelineBar } from './TimelineBar';

/** How many events show at a time; "טען אירועים קודמים" shows this many more. */
export const PAGE_SIZE = 50;

export interface TimelinePageProps {
  /** Oldest first, as the API returns them. `undefined` while loading. */
  events: TimelineEvent[] | undefined;
  loadFailed: boolean;
  onRetry: () => void;
  /** "מעבר אל": opens the screen that shows what the event is about. */
  onGo: (destination: EventDestination) => void;
  /** The mission's SOS: a closed SOS in the Timeline names its sender. Undefined while they load. */
  sos?: Sos[];
  /** The phone layout (Cm14): a bar with the title and the connection, no panel frame. */
  phone?: { connection: Connection };
}

type Filter = TimelineCategory | 'all';
const FILTERS: Filter[] = ['all', ...TIMELINE_CATEGORIES.map((c) => c.id)];

/** The operational Timeline (UC-C19, wireframe Cd14): significant events newest first, filterable by kind. */
export function TimelinePage({ events, loadFailed, onRetry, onGo, sos, phone }: TimelinePageProps) {
  const [filter, setFilter] = useChoiceParam('kind', FILTERS, 'all');
  const [shown, setShown] = useState(PAGE_SIZE);

  const senderOf = (sosId: string) => sos?.find((s) => s.id === sosId)?.sender;
  const newestFirst = events ? [...events].reverse() : [];
  const filtered = filter === 'all' ? newestFirst : newestFirst.filter((e) => CATEGORY_OF[e.type] === filter);
  const visible = filtered.slice(0, shown);
  const withDate = events ? spansDays(events) : false;
  const countOf = (category: TimelineCategory) => newestFirst.filter((e) => CATEGORY_OF[e.type] === category).length;
  const hasEvents = !!events && events.length > 0;

  const select = (next: Filter) => {
    setFilter(next);
    setShown(PAGE_SIZE);
  };

  const oldest = events?.[0];
  const newest = events?.at(-1);
  const num = (iso: string) => <span className={styles.num}>{formatEventTime(iso, withDate)}</span>;

  return (
    <section className={styles.panel} data-phone={phone ? true : undefined} aria-label="ציר זמן מבצעי">
      <TimelineBar phone={phone} />
      <div className={styles.section}>
        {oldest && newest && (
          <span className={styles.meta}>
            {events.length === 1 ? (
              <>אירוע משמעותי אחד, ב-{num(oldest.occurredAt)}</>
            ) : (
              <>
                {countWithNoun(events.length, 'אירוע משמעותי אחד', 'אירועים משמעותיים')}, מ-{num(oldest.occurredAt)} עד{' '}
                {num(newest.occurredAt)}, מהחדש לישן
              </>
            )}
          </span>
        )}
      </div>

      {hasEvents && (
        <div className={styles.section}>
          <ToggleButtonGroup
            className={styles.chips}
            aria-label="סינון לפי סוג אירוע"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[filter]}
            onSelectionChange={(keys) => select(chooseFirst(FILTERS, keys, 'all'))}
          >
            <ToggleButton id="all" className={styles.chip}>
              הכל <span className={styles.count}>{newestFirst.length}</span>
            </ToggleButton>
            {TIMELINE_CATEGORIES.filter((c) => countOf(c.id) > 0).map((c) => (
              <ToggleButton key={c.id} id={c.id} className={styles.chip}>
                {c.label} <span className={styles.count}>{countOf(c.id)}</span>
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </div>
      )}

      <div className={styles.body}>
        <ListState
          items={events}
          loadFailed={loadFailed}
          onRetry={onRetry}
          className={styles.empty}
          text={{
            failed: 'לא ניתן לטעון את ציר הזמן מהשרת.',
            loading: 'טוען ציר זמן…',
            empty: 'אין עדיין אירועים במסע הזה.',
          }}
        >
          {() => (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">שעה</th>
                  <th scope="col">סוג</th>
                  <th scope="col">אירוע</th>
                  <th scope="col">מעבר אל</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((event) => (
                  <EventRow key={event.id} event={event} withDate={withDate} onGo={onGo} senderOf={senderOf} />
                ))}
              </tbody>
            </table>
          )}
        </ListState>
      </div>

      {hasEvents && (
        <div className={`${styles.section} ${styles.footer}`}>
          <span className={styles.meta}>
            מוצגים {visible.length} מתוך {filtered.length}
          </span>
          {visible.length < filtered.length && (
            <Button size="sm" className={styles.more} onPress={() => setShown((n) => n + PAGE_SIZE)}>
              טען אירועים קודמים
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
