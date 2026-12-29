import { formatCallsign } from '@trace/domain';
import type { TimelineEvent } from '@trace/schemas';
import type { ComponentProps } from 'react';
import { Link } from 'react-aria-components';
import styles from './TimelinePage.module.css';
import { EventText } from '../../mission/EventText';
import {
  DESTINATION_LABEL,
  describeEvent,
  formatEventTime,
  type EventDestination,
  type SosSenderOf,
} from '../../mission/timelineEvent';

export function EventRow({
  event,
  withDate,
  onGo,
  senderOf,
  rowProps,
  detail,
  focused,
}: {
  rowProps?: ComponentProps<'tr'>;
  event: TimelineEvent;
  withDate: boolean;
  onGo: (destination: EventDestination) => void;
  senderOf: SosSenderOf;
  detail?: string;
  /** The entry that was asked for, by its notification. */
  focused?: boolean;
}) {
  const view = describeEvent(event, senderOf);
  // Every row's link says what it leads from, so links in a list are told apart.
  const plainText = view.segments
    .map((segment) => (typeof segment === 'string' ? segment : formatCallsign(segment.callsign)))
    .join('');
  return (
    <tr {...rowProps} data-danger={view.danger || undefined} data-focused={focused || undefined}>
      <td>
        <time dateTime={event.occurredAt} className={styles.num}>
          {formatEventTime(event.occurredAt, withDate)}
        </time>
      </td>
      <td>
        <span className={styles.badge} data-danger={view.danger || undefined} data-warning={view.warning || undefined}>
          {view.badge}
        </span>
      </td>
      <td>
        <EventText segments={view.segments} />
        {detail && <div className={styles.meta}>{detail}</div>}
      </td>
      <td>
        {view.destination !== null && (
          <Link
            className={styles.link}
            aria-label={`${DESTINATION_LABEL[view.destination]}: ${plainText}`}
            onPress={() => onGo(view.destination ?? 'map')}
          >
            {DESTINATION_LABEL[view.destination]}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 6-6 6 6 6" />
            </svg>
          </Link>
        )}
      </td>
    </tr>
  );
}
