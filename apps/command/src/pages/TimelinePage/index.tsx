import type { Sos, TimelineEvent } from '@trace/schemas';
import { Fragment, type ReactNode } from 'react';
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components';
import { chooseFirst } from '../../choose';
import { useChoiceParam } from '../../navigation/queryParams';
import { countOf as countWithNoun } from '../../plural';
import styles from './TimelinePage.module.css';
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
import { SpacerRow } from '../../components/SpacerRow';
import { useVirtualRows } from '../../hooks/useVirtualRows';
import { sosDetail } from './sosDetail';
import { useSosRequest, type SosRequest } from './useSosRequest';

/** The height of a one-line event row, until it is measured. */
const ROW_ESTIMATE = 44;

export interface TimelinePageProps {
  /** Oldest first, as the API returns them. `undefined` while loading. */
  events: TimelineEvent[] | undefined;
  loadFailed: boolean;
  onRetry: () => void;
  /** "מעבר אל": opens the screen that shows what the event is about. */
  onGo: (destination: EventDestination) => void;
  /** The mission's SOS: a closed SOS in the Timeline names its sender. Undefined while they load. */
  sos?: Sos[];
  /** What stays above the list whatever it shows: the active SOS. */
  pinned?: ReactNode;
  /** A notification asked for this SOS's entry: the list shows the SOS events and scrolls to it. */
  sosRequest?: SosRequest | null;
  onSosRequestDone?: () => void;
  /** The phone layout (Cm14): a bar with the title and the connection, no panel frame. */
  phone?: { connection: Connection };
}

type Filter = TimelineCategory | 'all';
const FILTERS: Filter[] = ['all', ...TIMELINE_CATEGORIES.map((c) => c.id)];

/** The operational Timeline (UC-C19, wireframe Cd14): significant events newest first, filterable by kind. */
export function TimelinePage(props: TimelinePageProps) {
  const { events, loadFailed, onRetry, onGo, sos, pinned, phone } = props;
  const [filter, setFilter] = useChoiceParam('kind', FILTERS, 'all');
  const asked = useSosRequest(props.sosRequest, props.onSosRequestDone, () => setFilter('sos'));

  const senderOf = (sosId: string) => sos?.find((s) => s.id === sosId)?.sender;
  const newestFirst = events ? [...events].reverse() : [];
  const filtered = filter === 'all' ? newestFirst : newestFirst.filter((e) => CATEGORY_OF[e.type] === filter);
  const { attach, rows, after, rowCount } = useVirtualRows({
    keys: filtered.map((e) => e.id),
    estimate: ROW_ESTIMATE,
    keepPlace: true,
    resetKey: filter,
    scrollTo: { key: filtered.find((e) => e.subject.id === asked?.sosId)?.id, request: asked },
  });
  const withDate = events ? spansDays(events) : false;
  const countOf = (category: TimelineCategory) => newestFirst.filter((e) => CATEGORY_OF[e.type] === category).length;
  const hasEvents = !!events && events.length > 0;

  const oldest = events?.[0];
  const newest = events?.at(-1);
  const num = (iso: string) => <span className={styles.num}>{formatEventTime(iso, withDate)}</span>;

  return (
    <section className={styles.panel} data-phone={phone ? true : undefined} aria-label="ציר זמן מבצעי">
      <TimelineBar phone={phone} />
      {pinned}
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
            onSelectionChange={(keys) => setFilter(chooseFirst(FILTERS, keys, 'all'))}
          >
            <ToggleButton id="all" className={styles.chip}>
              הכל <span className={styles.count}>{newestFirst.length}</span>
            </ToggleButton>
            {TIMELINE_CATEGORIES.filter((c) => countOf(c.id) > 0 || c.id === filter).map((c) => (
              <ToggleButton key={c.id} id={c.id} className={styles.chip}>
                {c.label} <span className={styles.count}>{countOf(c.id)}</span>
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </div>
      )}

      <div ref={attach} className={styles.body} data-virtual-scroll>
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
            <table className={styles.table} aria-rowcount={rowCount}>
              <thead>
                <tr>
                  <th scope="col">שעה</th>
                  <th scope="col">סוג</th>
                  <th scope="col">אירוע</th>
                  <th scope="col">מעבר אל</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ index, gap, props }) => {
                  const event = filtered[index];
                  return (
                    event && (
                      <Fragment key={event.id}>
                        <SpacerRow height={gap} columns={4} />
                        <EventRow
                          rowProps={props}
                          event={event}
                          withDate={withDate}
                          onGo={onGo}
                          senderOf={senderOf}
                          detail={sosDetail(event, sos)}
                          focused={asked?.sosId === event.subject.id}
                        />
                      </Fragment>
                    )
                  );
                })}
                <SpacerRow height={after} columns={4} />
              </tbody>
            </table>
          )}
        </ListState>
      </div>
    </section>
  );
}
