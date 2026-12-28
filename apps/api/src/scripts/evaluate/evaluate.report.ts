import { clopperPearson } from './evaluate.stats';
import type { Location } from './evaluate.metrics';
import type { CaseOutcome, CaseResult, ModelResult } from './evaluate.run';

const percent = (value: number) => `${Math.round(value * 100)}%`;
const km = (meters: number) => (meters / 1000).toFixed(1);
const level = (where: Location) =>
  !where.inRange ? 'out of range' : where.level === null ? '>95%' : `${where.level * 100}%`;
const area = (where: Location) => (where.areaKm2 === null ? '-' : where.areaKm2.toFixed(2));
const rank = (where: Location) => (where.percentile === null ? '-' : percent(where.percentile));

/** One row per case: what the two models said about the place where the person was found. */
export function caseTable(results: readonly CaseResult[], pick: (model: ModelResult) => Location): string {
  const rows = results.map(
    (r) =>
      `| ${r.id} | ${r.categoryId} | ${km(r.distanceMeters)} | ${km(r.radius95Meters)} | ${rank(pick(r.rings))} | ${level(pick(r.rings))} | ${area(pick(r.rings))} | ${rank(pick(r.map))} | ${level(pick(r.map))} | ${area(pick(r.map))} |`,
  );
  return [
    '| Case | Category | Found, km from LKP | Book 95% radius, km | Rings: rank | Rings: containment | Rings: km² | Map: rank | Map: containment | Map: km² |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}

/** For each containment level, how many cases each model held inside it, with the exact 95% interval of the share. */
export function summaryTable(results: readonly CaseResult[], pick: (model: ModelResult) => Location): string {
  const total = results.length;
  const line = (model: (r: CaseResult) => ModelResult, levelValue: number) => {
    const hits = results.filter((r) => {
      const where = pick(model(r));
      return where.inRange && where.massAbove !== null && where.massAbove < levelValue - 1e-12;
    }).length;
    const { low, high } = clopperPearson(hits, total);
    return `${hits}/${total} (${percent(low)}-${percent(high)})`;
  };
  const rows = [0.25, 0.5, 0.75, 0.95].map(
    (levelValue) =>
      `| ${percent(levelValue)} | ${line((r) => r.rings, levelValue)} | ${line((r) => r.map, levelValue)} |`,
  );
  return ['| Containment area | Rings only | Rings and terrain (the map) |', '| --- | --- | --- |', ...rows].join('\n');
}

const mean = (values: readonly number[]) =>
  values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length === 0
    ? null
    : sorted.length % 2
      ? (sorted[middle] ?? null)
      : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

/**
 * Mean and median of the area to search before the find, and how many cases each model ranked better. A case found
 * outside the mapped area has no such area, so it is counted apart and not as the same in both.
 */
export function comparisonLines(results: readonly CaseResult[], pick: (model: ModelResult) => Location): string {
  const pairs = results.flatMap((r) => {
    const rings = pick(r.rings).areaKm2;
    const map = pick(r.map).areaKm2;
    return rings === null || map === null ? [] : [{ rings, map }];
  });
  const fmt = (value: number | null) => (value === null ? '-' : value.toFixed(2));
  const summary = (values: number[]) => `${fmt(mean(values))} / ${fmt(median(values))}`;
  const better = pairs.filter((p) => p.map < p.rings).length;
  const worse = pairs.filter((p) => p.map > p.rings).length;
  const outside = results.length - pairs.length;
  return [
    `- Area to search before the find (km², mean / median): rings ${summary(pairs.map((p) => p.rings))}, map ${summary(pairs.map((p) => p.map))}.`,
    `- The map reached the find with a smaller area in ${better} of ${pairs.length} cases, a larger one in ${worse}, the same in ${pairs.length - better - worse}.`,
    ...(outside === 0
      ? []
      : [
          `- ${outside} ${outside === 1 ? 'case' : 'cases'} fell outside the mapped area and ${outside === 1 ? 'is' : 'are'} left out of both figures.`,
        ]),
  ].join('\n');
}

export function skippedLines(outcomes: readonly CaseOutcome[]): string {
  return outcomes.flatMap((o) => ('skipped' in o ? [`- ${o.id}: ${o.skipped}`] : [])).join('\n');
}
