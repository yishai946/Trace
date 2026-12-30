import { isolate } from '../../i18n/rtl';
import { spacing } from '@trace/design';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { openScreen } from '../../navigation/navigate';
import { useActivityOver } from '../../state/useActivityOver';
import { routes } from '../../navigation/routes';
import type { ReportFilter } from '../../reports/reportItems';
import { Button } from '../Button';
import { Notice } from '../Notice';
import { RejectedReportsNotice } from '../RejectedReportsNotice';
import { ReportsList } from '../ReportsList';
import { Screen } from '../Screen';
import { SegmentedChoice } from '../SegmentedChoice';
import { ReportsMapView } from './ReportsMapView';
import { useReportsScreen } from './useReportsScreen';

const filterOptions = [
  { value: 'polygon', label: 'בפוליגון שלי' },
  { value: 'mine', label: 'שלי' },
] as const;

const viewOptions = [
  { value: 'list', label: 'רשימה' },
  { value: 'map', label: 'מפה' },
] as const;

/** Said when the list shows what the phone saved because the server cannot be reached (UC-F11, decision 22). */
const REPORTS_NOT_UP_TO_DATE = 'הדיווחים נשמרו במכשיר ואינם עדכניים. הרשימה תתעדכן כשהחיבור יחזור.';

const emptyText: Record<ReportFilter, string> = {
  polygon: 'אין עדיין דיווחים בפוליגון',
  mine: 'עדיין לא נשלחו דיווחים',
};

/** Fm10: the reports of my polygon and my own, as a list or on the map, with their details (UC-F11, decisions 80, 81). */
export function ReportsScreen() {
  const router = useRouter();
  const screen = useReportsScreen();
  // After the activity ended the server refuses new reports and edits, and their screens are closed.
  const ended = useActivityOver();
  const { view, filter, assigned, items, selected, state } = screen;
  const edit = ended ? undefined : (id: string) => openScreen(router, { pathname: routes.reportEdit, params: { id } });

  const list: ReactNode = (
    <ReportsList
      items={items}
      state={state}
      empty={emptyText[filter]}
      selectedId={selected?.id ?? null}
      onSelect={screen.setSelectedId}
      onRetry={screen.retry}
      onEdit={edit}
    />
  );
  // The two choices sit one under the other: which reports, then how to see them.
  const choices = (
    <View style={styles.choices}>
      {assigned ? (
        <SegmentedChoice label="סינון דיווחים" options={filterOptions} value={filter} onChange={screen.setFilter} />
      ) : null}
      <SegmentedChoice label="תצוגה" options={viewOptions} value={view} onChange={screen.setView} />
    </View>
  );

  const staleNotice = screen.notUpToDate ? (
    <Notice icon="wifiOff" tone="warn" live>
      {REPORTS_NOT_UP_TO_DATE}
    </Notice>
  ) : null;

  return (
    <Screen
      title="דיווחים"
      subtitle={screen.polygonName ? `פוליגון ${isolate(screen.polygonName)}` : undefined}
      tabbed
      scroll={view === 'list'}
      footer={
        ended ? undefined : (
          <Button label="דיווח חדש" size="xl" block icon="plus" onPress={() => openScreen(router, routes.report)} />
        )
      }
    >
      {view === 'list' ? (
        <>
          <RejectedReportsNotice />
          {staleNotice}
          {choices}
          {list}
        </>
      ) : (
        <View style={styles.fill}>
          {/* One box for all of them: a notice that draws nothing must not leave its padding over the map. */}
          <View style={[styles.padded, styles.choices]}>
            <RejectedReportsNotice />
            {staleNotice}
            {choices}
          </View>
          <ReportsMapView screen={screen} list={list} onEdit={edit} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // `minHeight: 0` lets the map give up room to the open card, so the new-report button stays on the screen.
  fill: { flex: 1, minHeight: 0 },
  padded: { padding: spacing.space6 },
  choices: { gap: spacing.space4 },
});
