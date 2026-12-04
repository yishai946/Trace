import { describe, expect, it } from 'vitest';
import { reportFinding, reportHazard, reportLocated, sightingA, sightingC } from '../fixtures';
import { arrivalsOf } from '.';

const none = new Set<string>();

describe('arrivalsOf', () => {
  it('lists New reports and the searchers sightings not yet seen, newest first', () => {
    const arrivals = arrivalsOf({
      reports: [reportLocated, reportFinding, reportHazard],
      sightings: [sightingC],
      seen: none,
    });
    expect(arrivals.map((a) => [a.kind, a.id])).toEqual([
      ['sighting', sightingC.id],
      ['report', reportLocated.id],
      ['report', reportFinding.id],
    ]);
  });

  it('leaves out what was seen, handled reports and the commander sightings', () => {
    const seen = new Set([reportFinding.id]);
    const arrivals = arrivalsOf({ reports: [reportFinding, reportHazard], sightings: [sightingA, sightingC], seen });
    expect(arrivals.map((a) => a.id)).toEqual([sightingC.id]);
  });

  it('marks a located report as critical, since its own alert shows it', () => {
    const [located] = arrivalsOf({ reports: [reportLocated], sightings: [], seen: none });
    expect(located?.critical).toBe(true);
  });
});
