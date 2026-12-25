import { emptyMissionMapData } from '@trace/map';
import { describe, expect, it } from 'vitest';
import { missionMarkers } from '.';

describe('missionMarkers', () => {
  it('lists nothing while the mission shows no points', () => {
    expect(missionMarkers(emptyMissionMapData)).toEqual([]);
  });

  it('names the rally point, the LKP and the sighting being reported', () => {
    const markers = missionMarkers(
      { ...emptyMissionMapData, rally: [35, 31], lkp: { id: 'lkp', position: [35.1, 31], time: '13:05' } },
      { position: [35.2, 31], label: 'תצפית' },
    );

    expect(markers.map((m) => [m.id, m.icon, m.text])).toEqual([
      ['rally', 'rally', 'כינוס'],
      ['lkp', 'lkp', 'נראה לאחרונה 13:05'],
      ['sighting', 'sighting', 'תצפית'],
    ]);
  });

  it('gives a report a name only when it says the missing person was located', () => {
    const markers = missionMarkers({
      ...emptyMissionMapData,
      reports: [
        { id: 'a', position: [35, 31], time: '16:00', hazard: false },
        { id: 'b', position: [35, 31], time: '16:10', hazard: true },
        { id: 'c', position: [35, 31], time: '16:20', hazard: false, located: true },
      ],
    });

    expect(markers.map((m) => [m.id, m.icon, m.text])).toEqual([
      ['report-a', 'report', ''],
      ['report-b', 'hazard', ''],
      ['report-c', 'located', '16:20'],
    ]);
  });
});
