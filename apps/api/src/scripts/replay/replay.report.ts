import type { LngLat } from '@trace/geo';
import { MODELS, type Model } from './replay.run';
import type { Score } from './replay.score';
import * as scenario from './replay.scenario';

/** An hour since last seen as the day and time on the clock. */
export function clock(hour: number): string {
  const minutes = Math.round((hour + scenario.LAST_SEEN_HOUR) * 60);
  const day = minutes >= 1440 ? 'Fri' : 'Thu';
  const rest = minutes % 1440;
  return `${day} ${String(Math.floor(rest / 60)).padStart(2, '0')}:${String(rest % 60).padStart(2, '0')}`;
}

const NAMES: Record<Model, string> = {
  trace: 'TRACE map',
  rings: 'Rings only',
  nearest: 'No map (nearest first)',
  tracePerMinute: 'TRACE map, per meter walked',
  ringsPerMinute: 'Rings only, per meter walked',
  nearestOnce: 'No map, each cell once',
  split: 'TRACE map with area split',
  splitRings: 'Rings only with area split',
};
const HOURS = [scenario.atClock(18), scenario.atClock(0, 1), scenario.atClock(6, 1), scenario.atClock(12, 1)];

type Scorer = (model: Model, force: number, point: LngLat, arrival: number, hours: number[]) => Score;

function table(scorer: Scorer, point: LngLat, force: number, arrival: number): string {
  const header = `| Model | Find cell walked | km² by then | ${HOURS.map((h) => `P by ${clock(h)}`).join(' | ')} | P passes 50% |`;
  const rows = MODELS.map((model) => {
    const score = scorer(model, force, point, arrival, HOURS);
    const cells = [
      NAMES[model],
      score.reachedHour === null ? 'never' : clock(score.reachedHour),
      score.searchedKm2?.toFixed(1) ?? '-',
      ...score.detected.map((chance) => `${Math.round(chance * 100)}%`),
      score.halfHour === null ? 'never' : clock(score.halfHour),
    ];
    return `| ${cells.join(' | ')} |`;
  });
  return [header, header.replace(/[^|]+/g, ' --- '), ...rows].join('\n');
}

/** For each model and force, how much of the stretch towards Nitzanim was walked by each hour. */
export function stretchTable(shares: (model: Model, force: number, hours: number[]) => number[]): string {
  const header = `| Model | Searchers | ${HOURS.map((h) => `by ${clock(h)}`).join(' | ')} |`;
  const rows = [1, 0.5, 2].flatMap((force) =>
    MODELS.map((model) => {
      const values = shares(model, force, HOURS).map((share) => `${Math.round(share * 100)}%`);
      return `| ${[NAMES[model], `x${force}`, ...values].join(' | ')} |`;
    }),
  );
  return [header, header.replace(/[^|]+/g, ' --- '), ...rows].join('\n');
}

/** The main run for every find point, then the sensitivity to the searchers and to the arrival time. */
export function tables(scorer: Scorer): string {
  const [main = 0, ...others] = scenario.ARRIVALS;
  return scenario.FIND_POINTS.flatMap(({ label, point }) => [
    `### ${label}\n\n${table(scorer, point, 1, main)}`,
    ...[0.5, 2].map((force) => `#### ${label}, searchers x${force}\n\n${table(scorer, point, force, main)}`),
    ...others.map(
      (arrival) => `#### ${label}, child there by ${clock(arrival)}\n\n${table(scorer, point, 1, arrival)}`,
    ),
  ]).join('\n\n');
}
