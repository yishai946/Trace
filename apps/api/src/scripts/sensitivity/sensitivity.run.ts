import { mapAt, type MapSnapshot, type Stage } from './sensitivity.engine';
import type { Scenario } from './sensitivity.landscape';
import { compareMaps, type Difference } from './sensitivity.metrics';
import { PARAMETERS, changedValue, type TunedParameter } from './sensitivity.parameters';
import { baselineTuning } from './sensitivity.tuning';

/** The relative changes tried for every parameter: -50%, -25%, +25% and +50%. */
export const FACTORS: readonly number[] = [0.5, 0.75, 1.25, 1.5];

export interface Trial {
  factor: number;
  value: number;
  /** The change would have left the values the parameter can take, so it was held at the edge. */
  clamped: boolean;
  difference: Difference;
}

export interface ParameterResult {
  parameter: TunedParameter;
  baseline: number;
  trials: Trial[];
}

export interface ScenarioResult {
  scenario: Scenario;
  cells: number;
  radius95Meters: number;
  rows: ParameterResult[];
  /** The worst of five changes of 0.1% to 0.5% to the map's reach: the numerical noise, below which a difference means nothing. */
  noise: Difference;
  /** What the map leaves to the rest of the world. */
  rowProbability: number;
}

/** The largest difference of each kind among several. */
function worstOf(differences: readonly Difference[]): Difference {
  const largest = (pick: (difference: Difference) => number) => Math.max(0, ...differences.map(pick));
  return {
    moved: largest((d) => d.moved),
    overlap50: Math.min(1, ...differences.map((d) => d.overlap50)),
    spearman: Math.min(1, ...differences.map((d) => d.spearman)),
    maxZoneShift: largest((d) => d.maxZoneShift),
    meanZoneShift: largest((d) => d.meanZoneShift),
    restOfWorldShift: largest((d) => d.restOfWorldShift),
  };
}

/** Runs every parameter of every scenario one at a time against the baseline, up to the stage where it acts. */
export async function runScenario(scenario: Scenario): Promise<ScenarioResult> {
  const tuning = baselineTuning();
  const baselines = new Map<Stage, MapSnapshot>();
  const baselineAt = async (stage: Stage): Promise<MapSnapshot> => {
    const known = baselines.get(stage);
    if (known) return known;
    const made = await mapAt(scenario, tuning, stage);
    baselines.set(stage, made);
    return made;
  };
  const rows: ParameterResult[] = [];
  for (const parameter of PARAMETERS) {
    const baseline = parameter.read(tuning);
    const reference = await baselineAt(parameter.stage);
    const trials: Trial[] = [];
    for (const factor of FACTORS) {
      const value = changedValue(parameter, baseline, factor);
      const changed = await mapAt(scenario, parameter.write(tuning, value), parameter.stage);
      trials.push({
        factor,
        value,
        clamped: Math.abs(value - baseline * factor) > 1e-9,
        difference: compareMaps(reference, changed),
      });
    }
    rows.push({ parameter, baseline, trials });
  }
  const base = await baselineAt('base');
  const nudges: Difference[] = [];
  for (const nudge of [1.001, 1.002, 1.003, 1.004, 1.005]) {
    const nudged = await mapAt(scenario, { ...tuning, reachMargin: tuning.reachMargin * nudge }, 'base');
    nudges.push(compareMaps(base, nudged));
  }
  return {
    scenario,
    cells: base.keys.length,
    radius95Meters: base.radiiMeters[3],
    rows,
    noise: worstOf(nudges),
    rowProbability: base.rowProbability,
  };
}
