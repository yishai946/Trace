import { CLUE_STRENGTHS, TERRAIN_PARAMETERS, distanceModel, selectDistanceTable } from '@trace/domain';
import { describe, expect, it } from 'vitest';
import { mapAt } from './sensitivity.engine';
import { PARAMETERS, changedValue } from './sensitivity.parameters';
import { SCENARIOS } from './sensitivity.scenarios';
import { baselineTuning } from './sensitivity.tuning';

describe('the sensitivity run', () => {
  it('covers every value of the probability map that is ours', () => {
    const ids = new Set(PARAMETERS.map((parameter) => parameter.id));
    for (const key of Object.keys(TERRAIN_PARAMETERS)) expect(ids.has(key)).toBe(true);
    for (const source of Object.keys(CLUE_STRENGTHS)) {
      expect(ids.has(`clue.${source}.mass`)).toBe(true);
      expect(ids.has(`clue.${source}.spreadMeters`)).toBe(true);
    }
    for (const id of ['reachMargin', 'minPower', 'maxCluesMass', 'stripWidthMeters', 'sweep.forest', 'sweep.open']) {
      expect(ids.has(id)).toBe(true);
    }
  });

  it('reads the baseline from the code and writes one value at a time', () => {
    const tuning = baselineTuning();
    for (const parameter of PARAMETERS) {
      const value = parameter.read(tuning);
      expect(parameter.read(parameter.write(tuning, value * 2))).toBe(value * 2);
      expect(parameter.read(tuning)).toBe(value);
    }
  });

  it('holds a changed value inside the values the parameter can take', () => {
    const cliffFactor = PARAMETERS.find((parameter) => parameter.id === 'cliffFactor');
    if (!cliffFactor) throw new Error('missing');
    expect(changedValue(cliffFactor, 0.5, 1.5)).toBe(0.75);
    expect(changedValue(cliffFactor, 0.8, 1.5)).toBe(1);
  });

  it('runs the same calculation as the server, with the baseline map keeping the model rest of the world', async () => {
    const [scenario] = SCENARIOS;
    if (!scenario) throw new Error('no scenario');
    const map = await mapAt(scenario, baselineTuning(), 'base');
    const picked = selectDistanceTable(scenario.categoryId, scenario.terrainType);
    if (!picked) throw new Error('no table');
    const model = distanceModel(scenario.categoryId, picked.selector);
    const total = map.probabilities.reduce((sum, p) => sum + p, 0) + map.rowProbability;
    expect(total).toBeCloseTo(1, 9);
    expect(map.rowProbability).toBeGreaterThanOrEqual(model.rowProbability - 1e-9);
  });

  it('keeps the total at 1 after clues and after the search', async () => {
    const [scenario] = SCENARIOS;
    if (!scenario) throw new Error('no scenario');
    for (const stage of ['clues', 'search'] as const) {
      const map = await mapAt(scenario, baselineTuning(), stage);
      expect(map.probabilities.reduce((sum, p) => sum + p, 0) + map.rowProbability).toBeCloseTo(1, 9);
    }
  });
});
