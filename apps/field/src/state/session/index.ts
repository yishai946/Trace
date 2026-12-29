import type { OwnParticipation } from '@trace/schemas';
import { create } from 'zustand';
import { clearOutbox } from '../../outbox';
import { clearOfflinePackages } from '../../offline/store';
import { clearRoutes } from '../../routeLog';
import { recordTaskStatus, resetTaskIntervals } from '../../tracking/taskIntervals';
import { clearSavedNotifications, forgetRestored } from '../../notifications/persistence';
import { clearSavedMission, loadSavedMission, saveMission } from '../savedMission';
import { clearSavedProfile } from '../savedProfile';
import { saveSos } from '../savedSos';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { nextNotice, type AssignmentNotice } from './notice';
import { deleteToken, loadToken, saveToken } from './tokenStore';

export type { AssignmentNotice };

interface SessionState {
  /** Better Auth session token from the phone sign-in (UC-F01), sent as `Authorization: Bearer`. */
  token: string | null;
  /** The mission the searcher joined (UC-F02); the mission screens show it. */
  missionId: string | null;
  /** The searcher's participation in that mission, as the server last answered it. */
  participation: OwnParticipation | null;
  /**
   * Background GPS runs only while the searcher is Searching (UC-S01): it stops on pause, finish, ready and when the
   * activity ends or the searcher leaves the mission, and starts again on the next Start Search or Resume.
   */
  tracking: boolean;
  /** Whether the phone has GPS while tracking (decision 42); null before it was checked. */
  gpsAvailable: boolean | null;
  setGpsAvailable: (available: boolean | null) => void;
  /** Whether the phone's own GPS puts a Searching searcher outside their polygon, offline included (UC-S04). */
  outsidePolygon: boolean;
  setOutsidePolygon: (outside: boolean) => void;
  /** The phone's last read battery level in percent; null before the first reading (UC-S04). */
  batteryLevel: number | null;
  setBatteryLevel: (level: number) => void;
  /** Set when the commander assigned or moved the searcher while the app was open (UC-F05); cleared once seen. */
  assignmentNotice: AssignmentNotice | null;
  /** The searcher pressed "סיימתי פעילות" and the answer is not in yet: the end that follows is theirs, not the commander's. */
  selfFinishing: boolean;
  setSelfFinishing: (finishing: boolean) => void;
  /** The code of a join link opened before the join screen could show it, e.g. while signed out (UC-F02). */
  pendingJoinCode: string | null;
  /** Grows with every join link opened, so the same link opened again still counts. */
  joinLinkCount: number;
  /** True once the token saved on the device was read at launch; the start screen waits for it. */
  restored: boolean;
  /** Reads the token and the mission saved on the device (UC-F16). A token or a mission set meanwhile wins. */
  restore: () => Promise<void>;
  /** Keeps the token in memory and saves it on the device. */
  signIn: (token: string) => Promise<void>;
  /** Forgets the token, the mission and the unsent track points, on the device too. */
  signOut: () => Promise<void>;
  setMissionId: (missionId: string | null) => void;
  /** Enters the mission the searcher joined. */
  enterMission: (missionId: string, participation: OwnParticipation) => void;
  setPendingJoinCode: (code: string | null) => void;
  /** The participation as the server sent it now; notes an assignment or a move. */
  updateParticipation: (participation: OwnParticipation, changedAt?: number) => void;
  dismissAssignmentNotice: () => void;
}

/** Only a searcher who is Searching is tracked (#566, at the owner's request, instead of decision 20). */
function isTracking(participation: OwnParticipation): boolean {
  return participation.status !== 'ended' && participation.taskStatus === 'searching';
}

/**
 * Who the searcher is and which mission they are in. Signing in saves the token on the device (UC-F01), so
 * reopening the app does not ask to sign in again.
 */
export const useSession = create<SessionState>()((set, get) => ({
  token: null,
  missionId: null,
  participation: null,
  tracking: false,
  gpsAvailable: null,
  outsidePolygon: false,
  batteryLevel: null,
  assignmentNotice: null,
  selfFinishing: false,
  pendingJoinCode: null,
  joinLinkCount: 0,
  restored: false,
  restore: async () => {
    const [stored, saved] = await Promise.all([loadToken(), loadSavedMission()]);
    // Before the screens show, so an SOS that was not delivered is said from the first one (#1222).
    await useUndeliveredSos.getState().restore();
    // No token is not a sign-out: the device may have failed to read it. Only signing out or leaving the mission
    // forgets the saved mission, and it is restored only together with a token.
    set((s) => {
      const token = s.token ?? stored;
      const restoring = token && saved && s.missionId === null ? saved : null;
      if (!restoring) return { token, restored: true };
      const { missionId, participation } = restoring;
      resetTaskIntervals();
      recordTaskStatus(participation.taskStatus);
      return { token, restored: true, missionId, participation, tracking: isTracking(participation) };
    });
  },
  signIn: async (token) => {
    await saveToken(token);
    set({ token, restored: true });
  },
  signOut: async () => {
    await deleteToken();
    // Points kept for a later send belong to this searcher; they must not go out under the next sign-in.
    await clearOutbox().catch(() => undefined);
    await clearRoutes().catch(() => undefined);
    // The missing person's details saved for Offline belong to this searcher's mission only.
    await clearOfflinePackages().catch(() => undefined);
    await clearSavedMission();
    // The profile copy and the closed invitation belong to this searcher (UC-F18).
    await clearSavedProfile();
    // An SOS that was not delivered is this searcher's: it is not said to the next one.
    useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
    await saveSos(null);
    forgetRestored();
    await clearSavedNotifications();
    resetTaskIntervals();
    set({
      token: null,
      missionId: null,
      participation: null,
      tracking: false,
      outsidePolygon: false,
      batteryLevel: null,
      assignmentNotice: null,
      selfFinishing: false,
    });
  },
  setMissionId: (missionId) => {
    // The participation is unknown now, so what was saved for the earlier mission no longer applies.
    void clearSavedMission();
    forgetRestored();
    void clearSavedNotifications();
    // The route kept for an SOS belongs to the mission being left (decision 103).
    void clearRoutes().catch(() => undefined);
    resetTaskIntervals();
    set({
      missionId,
      participation: null,
      tracking: false,
      outsidePolygon: false,
      batteryLevel: null,
      assignmentNotice: null,
      selfFinishing: false,
    });
  },
  enterMission: (missionId, participation) => {
    // Joining again keeps the participation id: an SOS that was not delivered before the searcher left is not said now.
    const current = get().participation;
    if (current?.id !== participation.id || current.status === 'ended') {
      useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
    }
    void saveMission(missionId, participation);
    resetTaskIntervals();
    recordTaskStatus(participation.taskStatus);
    set({
      missionId,
      participation,
      tracking: isTracking(participation),
      outsidePolygon: false,
      batteryLevel: null,
      assignmentNotice: null,
      selfFinishing: false,
      pendingJoinCode: null,
    });
  },
  setPendingJoinCode: (pendingJoinCode) => set((s) => ({ pendingJoinCode, joinLinkCount: s.joinLinkCount + 1 })),
  updateParticipation: (participation, changedAt) => {
    const { missionId } = get();
    if (missionId) void saveMission(missionId, participation);
    recordTaskStatus(participation.taskStatus, changedAt);
    // An ended activity sends no SOS, so the route kept for one goes (decision 103).
    if (participation.status === 'ended') void clearRoutes().catch(() => undefined);
    set((s) => {
      const before = s.participation;
      const notice = nextNotice({
        before,
        after: participation,
        current: s.assignmentNotice,
        selfFinishing: s.selfFinishing,
      });
      const tracking = isTracking(participation);
      // A warning belongs to the polygon and the Searching state it was judged in.
      const outsidePolygon =
        s.outsidePolygon && participation.taskStatus === 'searching' && participation.polygonId === before?.polygonId;
      return { participation, tracking, outsidePolygon, assignmentNotice: notice };
    });
  },
  dismissAssignmentNotice: () => set({ assignmentNotice: null }),
  setSelfFinishing: (selfFinishing) => set({ selfFinishing }),
  setGpsAvailable: (gpsAvailable) => set({ gpsAvailable }),
  setOutsidePolygon: (outsidePolygon) => set({ outsidePolygon }),
  setBatteryLevel: (batteryLevel) => set({ batteryLevel }),
}));
