import type { Polygon } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { SOURCE, toMissionSources } from '.';
import { sampleData } from '../fixtures';

const square: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [35, 31.7],
      [35.01, 31.7],
      [35.01, 31.71],
      [35, 31.7],
    ],
  ],
};

describe('mission sources', () => {
  it('labels polygons and formats callsigns', () => {
    const sources = toMissionSources(sampleData);
    expect(sources[SOURCE.polygons].features[0]?.properties?.label).toBe('ואדי צפוני\n82%');
    expect(sources[SOURCE.units].features[0]?.properties?.callsign).toBe('07');
    expect(sources[SOURCE.lkp].features[0]?.properties?.label).toBe('נראה לאחרונה 13:05');
  });

  it('labels sightings with their number and time, and past LKPs with theirs', () => {
    const sources = toMissionSources(sampleData);
    expect(sources[SOURCE.sightings].features.map((f) => f.properties)).toEqual([
      { id: 's1', label: '1 15:40', suggested: true },
      { id: 's2', label: '2 14:22', suggested: false },
    ]);
    expect(sources[SOURCE.lkpHistory].features[0]?.properties).toEqual({ id: 'old', label: 'נראה לאחרונה 12:10' });
  });

  it('marks only the selected polygon', () => {
    const [polygon] = sampleData.polygons;
    if (!polygon) throw new Error('fixture has a polygon');
    const plain = toMissionSources(sampleData);
    const selected = toMissionSources({ ...sampleData, polygons: [{ ...polygon, selected: true }] });
    expect(plain[SOURCE.polygons].features[0]?.properties?.selected).toBe(false);
    expect(selected[SOURCE.polygons].features[0]?.properties?.selected).toBe(true);
  });

  it('marks a located report with a flag label and leaves the others unlabelled', () => {
    const sources = toMissionSources({
      ...sampleData,
      reports: [
        { id: 'plain', position: [35.1, 31.7], hazard: false },
        { id: 'haz', position: [35.1, 31.7], hazard: true, time: '16:40' },
        { id: 'found', position: [35.1, 31.7], hazard: false, located: true, time: '16:51' },
      ],
    });
    expect(sources[SOURCE.reports].features.map((f) => f.properties)).toEqual([
      { id: 'plain', hazard: false, located: false, label: '' },
      { id: 'haz', hazard: true, located: false, label: '' },
      { id: 'found', hazard: false, located: true, label: 'אותר 16:51' },
    ]);
  });

  it('labels an active SOS with its sender callsign', () => {
    const sources = toMissionSources({ ...sampleData, sos: [{ id: 'sos1', position: [35.1, 31.7], callsign: 7 }] });
    expect(sources[SOURCE.sos].features.map((f) => f.properties)).toEqual([{ id: 'sos1', label: 'SOS 07' }]);
  });

  it('draws each track in its polygon status and the searched ground per polygon', () => {
    const sources = toMissionSources({
      ...sampleData,
      tracks: [{ unitId: 'u7', status: 'active', positions: sampleData.tracks[0]?.positions ?? [] }],
      coverage: [{ polygonId: 'a', status: 'active', geometry: square }],
    });
    expect(sources[SOURCE.tracks].features[0]?.properties).toEqual({ unitId: 'u7', status: 'active' });
    expect(sources[SOURCE.coverage].features.map((f) => f.properties)).toEqual([{ polygonId: 'a', status: 'active' }]);
  });
});
