import { describe, expect, it } from 'vitest';
import type { CellFeatures, CellGround, FeatureDistances, LandCoverClass } from './types';
import { TERRAIN_PARAMETERS, featureWeight, groundOfCell, softenedMultiplier, terrainWeights } from './index';

const FAR: FeatureDistances = { road: 900, trail: 900, waterway: 900, water: 900, coastline: 9000, building: 900 };
const cell = (distances: Partial<FeatureDistances> = {}, inSea: boolean | null = false): CellFeatures => ({
  distances: { ...FAR, ...distances },
  inSea,
  landCover: null,
  slope: null,
});
const covered = (landCover: LandCoverClass | null, distances: Partial<FeatureDistances> = {}): CellFeatures => ({
  ...cell(distances),
  landCover,
});
const repeat = (ground: CellGround, times: number): CellGround[] => Array.from({ length: times }, () => ground);

describe('groundOfCell', () => {
  it('is unknown where the terrain was not loaded', () => {
    expect(groundOfCell({ distances: null, inSea: null, landCover: null, slope: null })).toBe('unknown');
    const none = { road: null, trail: null, waterway: null, water: null, coastline: null, building: null };
    expect(groundOfCell({ distances: none, inSea: null, landCover: null, slope: null })).toBe('unknown');
  });

  it('is blocked in the sea and inside a water body', () => {
    expect(groundOfCell(cell({}, true))).toBe('blocked');
    expect(groundOfCell(cell({ water: 0 }))).toBe('blocked');
  });

  it('names the feature close to the middle of the cell', () => {
    expect(groundOfCell(cell({ road: 12 }))).toBe('road');
    expect(groundOfCell(cell({ trail: 12 }))).toBe('linear');
    expect(groundOfCell(cell({ waterway: 12 }))).toBe('drainage');
    expect(groundOfCell(cell({ building: 12 }))).toBe('structure');
  });

  it('takes the shore for water, on land', () => {
    expect(groundOfCell(cell({ water: 20 }))).toBe('water');
    expect(groundOfCell(cell({ coastline: 20 }))).toBe('water');
  });

  it('takes the nearest of several features, and ground when none is near', () => {
    expect(groundOfCell(cell({ road: 25, trail: 5 }))).toBe('linear');
    expect(groundOfCell(cell({ road: 31, trail: 31 }))).toBe('ground');
  });

  it('treats a layer that was not imported as absent', () => {
    expect(groundOfCell(cell({ road: null, trail: 10 }))).toBe('linear');
    expect(groundOfCell(cell({ road: null, water: null, coastline: null }, null))).toBe('ground');
  });
});

describe('groundOfCell with land cover', () => {
  it('names the ground by its cover when no mapped feature is near', () => {
    expect(groundOfCell(covered('tree'))).toBe('woods');
    expect(groundOfCell(covered('shrub'))).toBe('shrub');
    expect(groundOfCell(covered('grass'))).toBe('field');
    expect(groundOfCell(covered('crop'))).toBe('field');
    expect(groundOfCell(covered('bare'))).toBe('rock');
    expect(groundOfCell(covered('built'))).toBe('structure');
    expect(groundOfCell(covered('wetland'))).toBe('ground');
  });

  it('lets a near road or trail win over the cover, and water cover block', () => {
    expect(groundOfCell(covered('tree', { trail: 5 }))).toBe('linear');
    expect(groundOfCell(covered('water'))).toBe('blocked');
  });

  it('uses the cover alone where the OSM layers were not loaded, and is unknown with neither', () => {
    const noOsm: CellFeatures = { distances: null, inSea: null, landCover: 'tree', slope: null };
    expect(groundOfCell(noOsm)).toBe('woods');
    expect(groundOfCell({ ...noOsm, landCover: null })).toBe('unknown');
  });
});

describe('terrainWeights', () => {
  // Hiker, temperate (book p. 185, 312 cases): road 13%, structure 13%, linear 25%, ... and 30% at woods, brush,
  // scrub, field and rock together, which OSM cannot tell apart ("ground").
  const grounds = [...repeat('ground', 90), ...repeat('road', 10)];

  it('sets a rare kind of ground against the book share, softened by the cases', () => {
    const weights = terrainWeights('hiker', grounds, { climate: 'temperate' });
    expect(weights.cases).toBe(312);
    expect(weights.origin).toEqual({ kind: 'book', source: { printedPage: 185, pdfPage: 205 } });
    // Raw road multiplier: (13/43) / 0.1 = 3.02; 312 cases keep 312/332 of the distance from 1.
    expect(weights.classes.road?.multiplier).toBeCloseTo(1 + (3.0233 - 1) * (312 / 332), 2);
    expect(weights.classes.road?.bookShare).toBeCloseTo(0.13);
    expect(weights.classes.road?.localShare).toBeCloseTo(0.1);
    // The ground the data cannot name takes what the book puts in the classes it cannot name: (30/43) / 0.9.
    expect(weights.classes.ground?.multiplier).toBeLessThan(1);
  });

  it('keeps the mass of the area: the local average multiplier stays near 1', () => {
    const weights = terrainWeights('hiker', grounds, { climate: 'temperate' });
    const mean = (90 * (weights.classes.ground?.multiplier ?? 0) + 10 * (weights.classes.road?.multiplier ?? 0)) / 100;
    expect(mean).toBeCloseTo(1, 1);
  });

  it('moves a multiplier less toward the book the fewer cases there are', () => {
    expect(softenedMultiplier(3, 17)).toBeCloseTo(1 + 2 * (17 / 37), 6);
    expect(softenedMultiplier(3, 312)).toBeGreaterThan(softenedMultiplier(3, 17));
    expect(softenedMultiplier(3, 0)).toBe(1);
    // Urban hikers rest on 17 cases: road 35% of the 41% the data can name, raw 8.5, softened to 17/37 of the way.
    const urban = terrainWeights('hiker', grounds, { climate: 'urban' });
    expect(urban.cases).toBe(17);
    expect(urban.classes.road?.multiplier).toBeCloseTo(1 + (8.5366 - 1) * (17 / 37), 2);
  });

  it('caps a multiplier however rare the ground is', () => {
    const rare = [...repeat('ground', 9999), 'road' as const];
    const weights = terrainWeights('hiker', rare, { climate: 'temperate' });
    expect(weights.classes.road?.multiplier).toBeLessThanOrEqual(5);
    expect(weights.classes.road?.multiplier).toBeGreaterThan(4);
    expect(weights.classes.ground?.multiplier).toBeGreaterThanOrEqual(0.2);
  });

  it('leaves a class the book leaves blank at 1', () => {
    // Dementia, dry: linear is blank.
    const weights = terrainWeights('dementia', [...repeat('ground', 5), ...repeat('linear', 5)], { climate: 'dry' });
    expect(weights.classes.linear?.bookShare).toBeNull();
    expect(weights.classes.linear?.multiplier).toBe(1);
  });

  it('is 1 everywhere when the book has no usable table for the category', () => {
    const weights = terrainWeights('no-such-category', grounds);
    expect(weights.origin).toBeNull();
    expect(weights.cases).toBeNull();
    expect(featureWeight(weights, 'road')).toBe(1);
    expect(featureWeight(weights, 'ground')).toBe(1);
  });

  it('still blocks the sea when the book has no table', () => {
    const weights = terrainWeights('no-such-category', [...grounds, 'blocked']);
    expect(featureWeight(weights, 'blocked')).toBe(0);
    expect(featureWeight(weights, 'road')).toBe(1);
  });

  it('weighs a cell without terrain data as 1 and does not count it in the local shares', () => {
    const withGaps = terrainWeights('hiker', [...grounds, ...repeat('unknown', 500)], { climate: 'temperate' });
    const without = terrainWeights('hiker', grounds, { climate: 'temperate' });
    expect(featureWeight(withGaps, 'unknown')).toBe(1);
    expect(withGaps.classes.road?.multiplier).toBeCloseTo(without.classes.road?.multiplier ?? 0, 6);
  });

  it('blocks the sea and water bodies', () => {
    const weights = terrainWeights('hiker', [...grounds, ...repeat('blocked', 40)], { climate: 'temperate' });
    expect(featureWeight(weights, 'blocked')).toBe(0);
    expect(weights.classes.road?.localShare).toBeCloseTo(0.1);
  });

  it('keeps a thin weight in water for a category the book finds mostly at water', () => {
    const weights = terrainWeights('water-related', [...repeat('ground', 5), ...repeat('blocked', 5)], {
      climate: 'person_in_water',
    });
    expect(featureWeight(weights, 'blocked')).toBeGreaterThan(0);
    expect(featureWeight(weights, 'blocked')).toBeLessThan(0.5);
  });

  it('is 1 for a table with no case count, since nothing says how far to trust it', () => {
    const weights = terrainWeights('water-related', [...repeat('ground', 5), ...repeat('road', 5)], {
      climate: 'watercraft',
    });
    expect(weights.cases).toBeNull();
    expect(featureWeight(weights, 'road')).toBe(1);
  });

  it('falls back to temperate, then to any table, when the asked climate has no usable one', () => {
    const asked = terrainWeights('hiker', grounds, { climate: 'tropical' });
    expect(asked.cases).toBe(312);
  });
});

describe('terrainWeights with land cover', () => {
  // Child 1-3 (pooled ages 1-12), temperate, 197 cases (p. 136): 13% of finds at woods, 1% brush, 2% scrub, 6% field, 1% rock.
  const area = [...repeat('woods', 20), ...repeat('field', 40), ...repeat('rock', 20), ...repeat('shrub', 20)];

  it('gives trees the weight of the book for a child, against how little wood there is', () => {
    const weights = terrainWeights('child-1-3', area, { climate: 'temperate', landCover: true });
    // Woods: 13 of the 23 the cover can name = 0.565 against a local share of 0.2, softened by 197/217.
    expect(weights.classes.woods?.multiplier).toBeCloseTo(1 + (0.5652 / 0.2 - 1) * (197 / 217), 2);
    expect(weights.classes.rock?.multiplier).toBeLessThan(1);
  });

  it('sums brush and scrub for the shrub ground', () => {
    const weights = terrainWeights('child-1-3', area, { climate: 'temperate', landCover: true });
    expect(weights.classes.shrub?.bookShare).toBeCloseTo(0.03);
  });

  it('pools woods and the rest into ground when the cover is not loaded', () => {
    const weights = terrainWeights('child-1-3', repeat('ground', 10), { climate: 'temperate' });
    // 13 + 1 + 2 + 6 + 1 = 23% of the finds are at places this data cannot name.
    expect(weights.classes.ground?.bookShare).toBeCloseTo(0.23);
  });
});

describe('terrain parameters passed in', () => {
  it('softens and caps by the values it is given', () => {
    expect(softenedMultiplier(4, 20)).toBeCloseTo(2.5, 9);
    expect(softenedMultiplier(4, 20, { ...TERRAIN_PARAMETERS, halfWeightCases: 60 })).toBeCloseTo(1 + 3 * 0.25, 9);
    expect(softenedMultiplier(4, 20, { ...TERRAIN_PARAMETERS, maxMultiplier: 2 })).toBe(2);
    expect(softenedMultiplier(1 / 10, 1000, { ...TERRAIN_PARAMETERS, maxMultiplier: 2 })).toBe(0.5);
  });

  it('names a cell by a feature within the near distance it is given', () => {
    const features: CellFeatures = {
      distances: { road: 50, trail: null, waterway: null, water: null, coastline: null, building: null },
      inSea: false,
      landCover: null,
      slope: null,
    };
    expect(groundOfCell(features)).toBe('ground');
    expect(groundOfCell(features, { nearMeters: 60 })).toBe('road');
  });
});
