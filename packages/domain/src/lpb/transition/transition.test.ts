import { describe, expect, it } from 'vitest';
import { climateAt, counterpartGround, envelopeOf, inTransitionZone, TRANSITION_ZONE } from './index';

describe('the transition zone between the temperate and the dry climate', () => {
  it('holds Beersheba, Arad and the Judean Desert, and not Tel Aviv, Jerusalem, Eilat or Haifa', () => {
    expect(inTransitionZone([34.79, 31.25])).toBe(true); // Beersheba
    expect(inTransitionZone([35.21, 31.26])).toBe(true); // Arad
    expect(inTransitionZone([35.35, 31.75])).toBe(true); // Judean Desert, east of Ma'ale Adumim
    expect(inTransitionZone([34.78, 32.08])).toBe(false); // Tel Aviv
    expect(inTransitionZone([35.21, 31.8])).toBe(false); // Jerusalem
    expect(inTransitionZone([34.95, 29.55])).toBe(false); // Eilat
    expect(inTransitionZone([35.0, 32.8])).toBe(false); // Haifa
  });

  it('is a closed ring that says it is our estimate and where it comes from', () => {
    const [first] = TRANSITION_ZONE.ring;
    expect(TRANSITION_ZONE.ring.at(-1)).toEqual(first);
    expect(TRANSITION_ZONE.origin).toBe('estimate');
    expect(TRANSITION_ZONE.reason.length).toBeGreaterThan(20);
  });
});

describe('the climate of a point', () => {
  it('is transition in the zone, dry to its south and temperate elsewhere', () => {
    expect(climateAt([34.79, 31.25])).toBe('transition');
    expect(climateAt([34.78, 32.08])).toBe('temperate');
    expect(climateAt([34.95, 29.55])).toBe('dry');
  });
});

describe('the counterpart ground', () => {
  it('keeps the relief and swaps the climate', () => {
    expect(counterpartGround('temperate-mountain')).toBe('dry-mountain');
    expect(counterpartGround('dry-mountain')).toBe('temperate-mountain');
    expect(counterpartGround('temperate-flat')).toBe('dry-flat');
    expect(counterpartGround('dry-flat')).toBe('temperate-flat');
  });

  it('has none for an urban ground or when no ground was named', () => {
    expect(counterpartGround('urban')).toBeNull();
    expect(counterpartGround(null)).toBeNull();
    expect(counterpartGround('swamp')).toBeNull();
  });
});

describe('the envelope of two maps', () => {
  it('takes the higher probability of each cell and scales the whole so that cells and the rest sum to 1', () => {
    const result = envelopeOf(
      { probabilities: [0.5, 0.1, 0.2], row: 0.2 },
      { probabilities: [0.1, 0.4, 0.3], row: 0.2 },
    );
    const total = result.probabilities.reduce((sum, p) => sum + p, 0) + result.row;
    expect(total).toBeCloseTo(1, 12);
    // raw maxima 0.5, 0.4, 0.3 and 0.2 for the rest: the sum is 1.4
    expect(result.probabilities[0]).toBeCloseTo(0.5 / 1.4, 12);
    expect(result.probabilities[1]).toBeCloseTo(0.4 / 1.4, 12);
    expect(result.row).toBeCloseTo(0.2 / 1.4, 12);
    expect(result.scale).toBeCloseTo(1 / 1.4, 12);
  });

  it('is the map itself when both maps are the same', () => {
    const map = { probabilities: [0.3, 0.2, 0.1], row: 0.4 };
    const result = envelopeOf(map, map);
    expect(result.scale).toBeCloseTo(1, 12);
    expect(result.probabilities).toEqual(map.probabilities);
  });

  it('refuses maps of different lengths', () => {
    expect(() => envelopeOf({ probabilities: [1], row: 0 }, { probabilities: [], row: 1 })).toThrow(RangeError);
  });
});
