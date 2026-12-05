import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { QueryWrapper, stubSeenServer, type SeenServer } from '../../testing/seenServer';
import { useImportLegacySeen } from './useImportLegacySeen';

const MISSION = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';

describe('useImportLegacySeen', () => {
  let server: SeenServer;
  beforeEach(() => {
    server = stubSeenServer();
  });

  it('sends what this browser kept to the server and removes it, so nothing comes back as new', async () => {
    localStorage.setItem(`trace.command.seen.${MISSION}`, JSON.stringify(['a', 'b']));
    localStorage.setItem(`trace.command.sosAck.${OTHER}`, JSON.stringify(['c']));
    localStorage.setItem('trace.command.theme', 'night');
    renderHook(() => useImportLegacySeen(), { wrapper: QueryWrapper });
    await waitFor(() => expect(server.posts).toHaveLength(2));
    expect(server.posts).toContainEqual({ missionId: MISSION, kind: 'seen', ids: ['a', 'b'] });
    expect(server.posts).toContainEqual({ missionId: OTHER, kind: 'sos_ack', ids: ['c'] });
    await waitFor(() => expect(localStorage.getItem(`trace.command.seen.${MISSION}`)).toBeNull());
    expect(localStorage.getItem(`trace.command.sosAck.${OTHER}`)).toBeNull();
    expect(localStorage.getItem('trace.command.theme')).toBe('night');
  });

  it('keeps the record when the server cannot be reached, and ignores what is unreadable', async () => {
    stubSeenServer({ fail: true });
    localStorage.setItem(`trace.command.seen.${MISSION}`, JSON.stringify(['a']));
    localStorage.setItem(`trace.command.seen.${OTHER}`, '{not json');
    renderHook(() => useImportLegacySeen(), { wrapper: QueryWrapper });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(localStorage.getItem(`trace.command.seen.${MISSION}`)).not.toBeNull();
  });
});
