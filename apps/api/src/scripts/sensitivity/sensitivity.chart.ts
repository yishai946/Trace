import type { ScenarioResult } from './sensitivity.run';

const BAR_WIDTH = 40;

/** The probability that moved to other cells at the largest change tried, -50% or +50%. */
export function movement50(row: ScenarioResult['rows'][number]): number {
  return Math.max(0, ...row.trials.map((trial) => trial.difference.moved));
}

/**
 * A bar chart in text of how much probability each parameter moves to other cells in one scenario when it changes by up
 * to 50%, the most moving first. A full bar is `fullAt` of the probability. Text, so it reads in both themes on GitHub.
 */
export function movementChart(result: ScenarioResult, fullAt = 0.25): string {
  const rows = result.rows
    .map((row) => ({ id: row.parameter.id, movement: movement50(row) }))
    .sort((a, b) => b.movement - a.movement);
  const width = Math.max(...rows.map((row) => row.id.length));
  return rows
    .map(({ id, movement }) => {
      const length = Math.min(BAR_WIDTH, Math.round((movement / fullAt) * BAR_WIDTH));
      return `${id.padEnd(width)}  ${'█'.repeat(length)}${length === 0 && movement > 0 ? '▏' : ''} ${(movement * 100).toFixed(1)}%`;
    })
    .join('\n');
}
