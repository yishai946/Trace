import { Link } from 'react-aria-components';
import styles from './MissionNav.module.css';

/** `notifications` is a page of the mission that the bell opens; it is not an item of the navigation. */
export type MissionView =
  'map' | 'polygons' | 'searchers' | 'reports' | 'messages' | 'sos' | 'timeline' | 'notifications';

type NavView = Exclude<MissionView, 'notifications'>;

interface MissionNavProps {
  missionName: string;
  view: MissionView;
  onNavigate: (view: MissionView) => void;
  /** A number after a label, e.g. the New reports or the active SOS; shown only above zero; null is "not known" and shows "?". */
  counts?: Partial<Record<MissionView, number | null>>;
}

/** Icons of Trace Wireframes Cd14: 16px line icons in `currentColor`. */
const icons: Record<NavView, React.ReactNode> = {
  map: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18" />
    </>
  ),
  polygons: <path d="M5 6l7-3 8 5-2 10-11 2-3-8z" />,
  searchers: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6" />
    </>
  ),
  reports: (
    <>
      <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  messages: <path d="M4 5h16v11H9l-5 4z" />,
  sos: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16h.01" />
    </>
  ),
  timeline: (
    <>
      <path d="M12 3v18" />
      <circle cx="12" cy="7" r="2" />
      <circle cx="12" cy="16" r="2" />
    </>
  ),
};

/** What the number after a label counts, for screen readers: the New reports, the active SOS. */
const countNoun: Partial<Record<NavView, string>> = { sos: 'פעילות' };

const items: { view: NavView; label: string }[] = [
  { view: 'map', label: 'לוח מבצעי' },
  { view: 'polygons', label: 'אזורי חיפוש' },
  { view: 'searchers', label: 'מחפשים' },
  { view: 'reports', label: 'דיווחים' },
  { view: 'messages', label: 'הודעות' },
  { view: 'sos', label: 'SOS' },
  { view: 'timeline', label: 'ציר זמן' },
];

/** Mission navigation (Trace Wireframes Cd14, Cd10 `tcx-nav`): the live map, the searcher pool, reports, messages and the Timeline. More screens join as they are built. */
export function MissionNav({ missionName, view, onNavigate, counts }: MissionNavProps) {
  return (
    <nav aria-label="ניווט מסע" className={styles.nav}>
      <div className={styles.label}>{missionName}</div>
      {items.map((item) => {
        const raw = counts?.[item.view];
        const unknown = raw === null;
        const count = raw ?? 0;
        return (
          <Link
            key={item.view}
            className={styles.item}
            aria-current={item.view === view ? 'page' : undefined}
            aria-label={
              unknown
                ? `${item.label}, המצב לא ידוע`
                : count > 0
                  ? `${item.label}, ${count} ${countNoun[item.view] ?? 'חדשים'}`
                  : undefined
            }
            onPress={() => onNavigate(item.view)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {icons[item.view]}
            </svg>
            {item.label}
            {(unknown || count > 0) && (
              <span className={styles.count} data-danger={item.view === 'sos' || undefined}>
                {unknown ? '?' : count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
