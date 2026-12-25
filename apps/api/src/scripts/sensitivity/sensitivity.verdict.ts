import type { ParameterResult, ScenarioResult } from './sensitivity.run';

export type Influence = 'high' | 'medium' | 'low';

/** Where the lines between high, medium and low influence lie: our own choice, set here so the report states them. */
export const INFLUENCE_THRESHOLDS = { high: 0.05, medium: 0.01 } as const;

/**
 * The most probability that moved to other cells when the parameter changed by 25% either way (0 to 1), less the noise
 * of the scenario: what a change of 0.1% to the reach already moves, which says nothing about the parameter.
 */
export function movement25(row: ParameterResult, noise = 0): number {
  const moves = row.trials.filter((trial) => Math.abs(trial.factor - 1) < 0.3).map((trial) => trial.difference.moved);
  return Math.max(0, Math.max(0, ...moves) - noise);
}

export function influenceOf(movement: number): Influence {
  if (movement >= INFLUENCE_THRESHOLDS.high) return 'high';
  return movement >= INFLUENCE_THRESHOLDS.medium ? 'medium' : 'low';
}

export interface Verdict {
  id: string;
  label: string;
  worst: number;
  worstScenario: string;
  influence: Influence;
  /** In how many scenarios a change of 25% moved probability by the medium threshold or more. */
  activeIn: number;
}

/** One line per parameter: its largest movement over the scenarios. */
export function verdicts(results: readonly ScenarioResult[]): Verdict[] {
  const first = results[0];
  if (!first) return [];
  return first.rows.map((row, index) => {
    const perScenario = results.map((result) => ({
      title: result.scenario.title,
      movement: movement25(result.rows[index] ?? row, result.noise.moved),
    }));
    const worst = perScenario.reduce(
      (best, item) => (item.movement > best.movement ? item : best),
      perScenario[0] ?? { title: '', movement: 0 },
    );
    return {
      id: row.parameter.id,
      label: row.parameter.label,
      worst: worst.movement,
      worstScenario: worst.title,
      influence: influenceOf(worst.movement),
      activeIn: perScenario.filter((item) => item.movement >= INFLUENCE_THRESHOLDS.medium).length,
    };
  });
}
