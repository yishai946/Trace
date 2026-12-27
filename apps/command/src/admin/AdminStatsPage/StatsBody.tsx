import { LPB_CATEGORIES, MISSION_STATUSES } from '@trace/domain';
import type { AdminStats } from '@trace/schemas';
import { MISSION_STATUS_LABELS } from '../../mission/missionStatus';
import { Bars, type Bar } from './Bars';
import styles from './AdminStatsPage.module.css';

const number = (value: number | null, unit = '') => (value === null ? '—' : `${Math.round(value * 10) / 10}${unit}`);

const categoryName = (id: string | null) =>
  id === null ? 'לא ידוע' : (LPB_CATEGORIES.find((c) => c.id === id)?.nameHe ?? id);

/** The cards and bars of one statistics answer. */
export function StatsBody({ stats }: { stats: AdminStats }) {
  const states: Bar[] = MISSION_STATUSES.map((id) => ({
    label: MISSION_STATUS_LABELS[id].label,
    value: stats.byStatus[id],
  }));
  const categories: Bar[] = stats.categories.map((c) => ({ label: categoryName(c.category), value: c.count }));
  const cards = [
    { label: 'מסעות', value: String(stats.total) },
    { label: 'משך ממוצע (דקות)', value: number(stats.averageDurationMinutes) },
    { label: 'מחפשים ממוצע למסע', value: number(stats.averageSearchers) },
    { label: 'כיסוי ממוצע', value: number(stats.averageCoverage, '%') },
    { label: 'התראות SOS', value: String(stats.sosAlerts) },
  ];
  return (
    <>
      <dl className={styles.cards}>
        {cards.map((card) => (
          <div key={card.label} className={styles.card}>
            <dt>{card.label}</dt>
            <dd>{card.value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.charts}>
        <Bars title="מסעות לפי מצב" bars={states} />
        <Bars title="מסעות לפי קטגוריית נעדר" bars={categories} empty="אין מסעות בטווח." />
      </div>
    </>
  );
}
