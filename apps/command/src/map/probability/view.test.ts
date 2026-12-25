import { defaultProbabilityView } from '@trace/map';
import { describe, expect, it } from 'vitest';
import { parseProbabilityView, readProbabilityView, saveProbabilityView } from './view';

describe('parseProbabilityView', () => {
  it('reads a saved choice field by field', () => {
    expect(parseProbabilityView('{"heat":false,"containment":true,"opacity":0.4}')).toEqual({
      heat: false,
      containment: true,
      opacity: 0.4,
    });
  });

  it('falls back to the default for a missing, damaged or out of range value', () => {
    expect(parseProbabilityView(null)).toEqual(defaultProbabilityView);
    expect(parseProbabilityView('{oops')).toEqual(defaultProbabilityView);
    expect(parseProbabilityView('{"heat":"yes","opacity":7}')).toEqual(defaultProbabilityView);
  });
});

describe('the saved choice', () => {
  it('is kept across reads', () => {
    saveProbabilityView({ heat: false, containment: false, opacity: 0.5 });
    expect(readProbabilityView()).toEqual({ heat: false, containment: false, opacity: 0.5 });
  });
});
