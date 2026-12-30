import { useSession } from '../session';

/** The searcher's participation is over: the commander removed them (UC-C18) or they finished (UC-F15). */
export function useActivityOver(): boolean {
  return useSession((s) => s.assignmentNotice?.kind === 'ended' || s.participation?.status === 'ended');
}
