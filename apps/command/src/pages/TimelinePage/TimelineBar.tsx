import type { Connection } from '../../components/ConnectionStatus';
import { PhoneScreenBar } from '../../mission/PhoneScreenBar';
import styles from './TimelinePage.module.css';

const TITLE = 'ציר זמן מבצעי';

/** The page's title: a heading of the panel, or on the phone the screen bar with the connection (Cm14). */
export function TimelineBar({ phone }: { phone?: { connection: Connection } }) {
  if (phone) return <PhoneScreenBar title={TITLE} connection={phone.connection} />;
  return <h1 className={styles.title}>{TITLE}</h1>;
}
