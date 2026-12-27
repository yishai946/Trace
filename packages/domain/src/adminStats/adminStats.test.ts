import { describe, expect, it } from 'vitest';
import { summarizeMissions, type MissionStatRow } from '.';

const row = (patch: Partial<MissionStatRow>): MissionStatRow => ({
  status: 'active',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  endedAt: null,
  searcherCount: 0,
  coverage: null,
  lpbCategory: null,
  sosCount: 0,
  ...patch,
});

describe('summarizeMissions', () => {
  it('gives zeros and nulls without missions', () => {
    expect(summarizeMissions([])).toEqual({
      total: 0,
      byStatus: { active: 0, paused: 0, ended_located: 0, ended_stopped: 0 },
      averageDurationMinutes: null,
      averageSearchers: null,
      averageCoverage: null,
      sosAlerts: 0,
      categories: [],
    });
  });

  it('counts by state, averages duration over ended missions only and coverage over those that have one', () => {
    const summary = summarizeMissions([
      row({
        status: 'ended_located',
        endedAt: new Date('2026-12-01T12:00:00Z'),
        searcherCount: 4,
        coverage: 80,
        sosCount: 1,
      }),
      row({ status: 'ended_stopped', endedAt: new Date('2026-12-01T11:00:00Z'), searcherCount: 2, coverage: 40 }),
      row({ status: 'active', searcherCount: 3 }),
      row({ status: 'paused', searcherCount: 3, sosCount: 2 }),
    ]);
    expect(summary.total).toBe(4);
    expect(summary.byStatus).toEqual({ active: 1, paused: 1, ended_located: 1, ended_stopped: 1 });
    expect(summary.averageDurationMinutes).toBe(90);
    expect(summary.averageSearchers).toBe(3);
    expect(summary.averageCoverage).toBe(60);
    expect(summary.sosAlerts).toBe(3);
  });

  it('counts categories, the most common first, with unknown as null', () => {
    const summary = summarizeMissions([
      row({ lpbCategory: 'hiker' }),
      row({ lpbCategory: 'dementia' }),
      row({ lpbCategory: 'hiker' }),
      row({}),
    ]);
    expect(summary.categories).toEqual([
      { category: 'hiker', count: 2 },
      { category: 'dementia', count: 1 },
      { category: null, count: 1 },
    ]);
  });
});
