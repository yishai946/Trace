import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useSession } from '../../state/session';
import { openMission } from '../navigate';

/**
 * The participation ended (UC-C18, UC-F15): from any screen, the searcher is taken to the map, which says so. An end
 * that was already there when the app opened moves nothing, so a join link still opens the join screen.
 */
export function useLeaveWhenRemoved(): void {
  const router = useRouter();
  const removed = useSession((s) => s.assignmentNotice?.kind === 'ended');
  const status = useSession((s) => s.participation?.status);
  const previous = useRef(status);
  useEffect(() => {
    if (removed) openMission(router);
  }, [removed, router]);
  useEffect(() => {
    const finished = !!previous.current && previous.current !== 'ended' && status === 'ended';
    previous.current = status;
    if (finished) openMission(router);
  }, [status, router]);
}
