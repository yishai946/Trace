import { countOf } from '../../plural';
import type { Report } from '@trace/schemas';
import { Button, Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import styles from './MissionSheet.module.css';
import { Button as ActionButton } from '../../components/Button';
import { choose } from '../../choose';
import { ReportRow } from '../ReportRow';
import { statusCounts } from '../reportView';
import { listedSearchers, SearcherList, type SearcherListProps } from './SearcherList';

export const SHEET_TABS = ['alerts', 'searchers', 'reports'] as const;
export type SheetTab = (typeof SHEET_TABS)[number];

export interface MissionSheetProps extends SearcherListProps {
  tab: SheetTab;
  onTabChange: (tab: SheetTab) => void;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  /** Newest first. Undefined while they load. */
  reports: Report[] | undefined;
  reportsFailed: boolean;
  /** A tap on a report opens the Reports screen on it. */
  onOpenReport: (id: string) => void;
  /** The alerts tab says how many notifications wait and opens them; missing, it says there are none. */
  notifications?: { unreadCount: number; onOpenPage: () => void };
}

/**
 * The bottom sheet of the phone mission screen (Console "Command בטלפון", wireframe Cm04): alerts, searchers and
 * reports in tabs under a grab handle that collapses and expands it.
 */
export function MissionSheet({
  tab,
  onTabChange,
  expanded,
  onExpandedChange,
  participants,
  participantsFailed,
  polygons,
  missionEnded,
  onOpenSearcher,
  reports,
  reportsFailed,
  onOpenReport,
  outside,
  notifications,
}: MissionSheetProps) {
  const searchers = listedSearchers(participants, missionEnded);

  const newReports = reports ? statusCounts(reports).new : 0;

  const reportsBody = () => {
    if (reports) {
      if (reports.length === 0) return <p className={styles.empty}>עוד לא התקבלו דיווחים במסע הזה.</p>;
      return (
        <ul className={styles.list}>
          {reports.map((report) => (
            <li key={report.id}>
              <ReportRow report={report} polygons={polygons} onSelect={onOpenReport} />
            </li>
          ))}
        </ul>
      );
    }
    if (reportsFailed) return <p className={styles.empty}>לא ניתן לטעון את הדיווחים מהשרת.</p>;
    return <p className={styles.empty}>טוען דיווחים…</p>;
  };

  return (
    <section className={styles.sheet} data-expanded={expanded || undefined} aria-label="מצב המסע">
      <Button
        className={styles.grab}
        aria-expanded={expanded}
        aria-label={expanded ? 'הקטנת הגיליון' : 'הרחבת הגיליון'}
        onPress={() => onExpandedChange(!expanded)}
      >
        <span className={styles.handle} aria-hidden="true" />
      </Button>
      {expanded && (
        <Tabs
          selectedKey={tab}
          onSelectionChange={(key) => onTabChange(choose(SHEET_TABS, key, tab))}
          className={styles.tabsRoot}
        >
          <TabList className={styles.tabs} aria-label="תצוגה">
            <Tab id="alerts" className={styles.tab}>
              התראות
            </Tab>
            <Tab id="searchers" className={styles.tab}>
              מחפשים {searchers && <span className={styles.count}>{searchers.length}</span>}
            </Tab>
            <Tab id="reports" className={styles.tab}>
              דיווחים {newReports > 0 && <span className={styles.count}>{newReports}</span>}
            </Tab>
          </TabList>
          <TabPanel id="alerts" className={styles.body}>
            <p className={styles.empty}>
              {countOf(
                notifications?.unreadCount ?? 0,
                'התראה אחת שלא נקראה.',
                'התראות שלא נקראו.',
                'אין התראות שלא נקראו.',
              )}
            </p>
            {notifications && <ActionButton onPress={notifications.onOpenPage}>פתח את ההתראות</ActionButton>}
          </TabPanel>
          <TabPanel id="searchers" className={styles.body}>
            <SearcherList
              participants={participants}
              participantsFailed={participantsFailed}
              polygons={polygons}
              outside={outside}
              missionEnded={missionEnded}
              onOpenSearcher={onOpenSearcher}
            />
          </TabPanel>
          <TabPanel id="reports" className={styles.body}>
            {reportsBody()}
          </TabPanel>
        </Tabs>
      )}
    </section>
  );
}
