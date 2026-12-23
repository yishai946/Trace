import { describe, expect, it } from 'vitest';
import dataset from '../../../../../docs/research/israeli-cases/cases.json';
import { IsraeliCase, IsraeliCases } from './index';

const valid = {
  id: 'IL-001',
  missingOn: '2026-07',
  ageGroup: 'child-0-6',
  ageYears: 4,
  isridCategory: 'child-4-6',
  terrain: 'coast-dunes',
  lastKnownPoint: { lat: 31.7, lon: 34.6, basis: 'approximated-from-text' },
  foundPoint: null,
  reportedDistanceKm: null,
  hoursUntilFound: null,
  outcome: 'found-alive',
  sources: [{ url: 'https://example.com/a', publisher: 'Example', publishedOn: '2026-07-24' }],
  notes: null,
};

describe('IsraeliCase', () => {
  it('accepts a case with unknown values as null', () => {
    expect(IsraeliCase.safeParse(valid).success).toBe(true);
  });

  it('requires at least one source', () => {
    expect(IsraeliCase.safeParse({ ...valid, sources: [] }).success).toBe(false);
  });

  it('rejects coordinates finer than 100 m', () => {
    const point = { lat: 31.70012, lon: 34.6, basis: 'reported' };
    expect(IsraeliCase.safeParse({ ...valid, lastKnownPoint: point }).success).toBe(false);
  });

  it('rejects fields that could identify a person', () => {
    expect(IsraeliCase.safeParse({ ...valid, name: 'x' }).success).toBe(false);
  });

  it('rejects extra fields inside a point or a source', () => {
    const point = { lat: 31.7, lon: 34.6, basis: 'reported', street: 'x' };
    expect(IsraeliCase.safeParse({ ...valid, lastKnownPoint: point }).success).toBe(false);
    const source = { ...valid.sources[0], author: 'x' };
    expect(IsraeliCase.safeParse({ ...valid, sources: [source] }).success).toBe(false);
  });

  it('rejects duplicate ids', () => {
    expect(IsraeliCases.safeParse([valid, valid]).success).toBe(false);
  });
});

describe('docs/research/israeli-cases/cases.json', () => {
  it('matches the schema', () => {
    const parsed = IsraeliCases.safeParse(dataset);
    expect(parsed.error?.issues ?? []).toEqual([]);
  });

  // Issue #600 asks for 15 to 30 cases; enabled once they are collected from sources that can be opened.
  it.todo('has at least 15 cases');
});
