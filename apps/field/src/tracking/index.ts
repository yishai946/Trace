import {
  Accuracy,
  hasStartedLocationUpdatesAsync,
  startLocationUpdatesAsync,
  stopLocationUpdatesAsync,
} from 'expo-location';
import { addBatteryLevelListener } from 'expo-battery';
import { addNetworkStateListener } from 'expo-network';
import { defineTask } from 'expo-task-manager';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { flushOutbox } from '../outbox';
import { useSession } from '../state/session';
import { sightingSender } from '../sightings/sender';
import { reportBattery } from './batteryReport';
import { noteGps } from './gpsStatus';
import { reportPhotoSender, reportSender } from '../reports/senders';
import { profileSender } from '../profile/sender';
import { noteRouteDeviation } from './routeDeviation';
import { noteLocalPresence } from './polygonPresence';
import { LOCATION_TASK, recordFixes, trackPointSender } from './locationTask';
import type { Fix } from './trackPoints';
import { forgetLocationSent } from './locationSent';

const SAMPLE_INTERVAL_MS = 5_000;

/**
 * Where GPS fixes come from (TECH_STACK.md). The app talks to this interface only, so a more reliable background
 * library can replace expo-location later without touching the rest.
 */
export interface LocationTracker {
  start(): Promise<void>;
  stop(): Promise<void>;
}

// The task must be defined when the bundle loads, outside any component: the phone may start the app in the
// background to deliver fixes, with no screen mounted (expo-task-manager).
if (Platform.OS !== 'web') defineTask<{ locations: Fix[] }>(LOCATION_TASK, receiveFixes);

/**
 * The background task's handler: saves each batch on the device, then sends what waits (UC-S01). A batch the server
 * cannot take now stays in the outbox and goes out on a later trigger (`useOutboxSync`).
 */
export async function receiveFixes({ data, error }: { data?: { locations: Fix[] }; error: unknown }): Promise<void> {
  // The phone could not get a location (services off, permission revoked): GPS is lost, also with the app in the
  // background, where the screens' checks do not run (decision 42).
  if (error) {
    await noteGps(false);
    return;
  }
  if (!data) return;
  // A failed save is not worth crashing the task: the next fix is saved on its own.
  await recordFixes(data.locations).catch(() => undefined);
  // Judged on the phone from the saved polygon, so the warning does not wait for a connection (UC-S04).
  await noteLocalPresence(data.locations).catch(() => undefined);
  // The gentle reminder to keep to the scan route, judged on the phone too (#606).
  await noteRouteDeviation(data.locations).catch(() => undefined);
  await syncOutbox();
}

/**
 * When the server says an activity ended (it may have while the socket was down), the phone stops tracking instead of
 * sampling GPS for nothing. Another mission's answer only drops its stored points.
 */
async function stopTrackingIfCurrent(endedMissionId: string): Promise<void> {
  const { missionId, participation, updateParticipation } = useSession.getState();
  if (missionId !== endedMissionId) return;
  if (participation) updateParticipation({ ...participation, status: 'ended', taskStatus: null });
  await expoLocationTracker.stop().catch(() => undefined);
}

const trackSender = trackPointSender((missionId) => void stopTrackingIfCurrent(missionId));

/**
 * Sends what waits in the outbox: track points, sightings, field reports and their photos, and the searcher profile
 * (UC-S01, UC-F10, UC-F09, UC-S03, UC-F18), then the battery level.
 * Never throws: what fails stays queued for the next trigger.
 */
export async function syncOutbox(): Promise<void> {
  await flushOutbox({
    'track-point': trackSender,
    sighting: sightingSender,
    report: reportSender,
    'report-photo': reportPhotoSender,
    profile: profileSender,
  }).catch(() => undefined);
  // The battery level goes with the points (UC-C10, decision 13).
  await reportBattery();
}

/**
 * Sends what waits in the outbox when there is a reason to try: the session has a token, the phone gets a connection
 * again, or the app comes to the foreground. No timer: after each background delivery `receiveFixes` tries too.
 */
export function useOutboxSync(): void {
  const token = useSession((s) => s.token);
  useEffect(() => {
    if (Platform.OS === 'web' || !token) return;
    void syncOutbox();
    const network = addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) void syncOutbox();
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncOutbox();
      // The live connection drops in the background: one last report keeps the commander's view Online meanwhile (#520).
      else void reportBattery(undefined, true);
    });
    // The phone tells when the level changes, so a drop below the threshold warns at once, not at the next trigger (UC-S04).
    const battery = addBatteryLevelListener(({ batteryLevel }) => void reportBattery(async () => batteryLevel));
    return () => {
      battery.remove();
      network.remove();
      appState.remove();
    };
  }, [token]);
}

/**
 * Background GPS through expo-location. Decision 101 samples every 5 s or 10 m: Android takes the 5 s interval, and a
 * distance filter would silence a searcher who stands still (no points, no battery report, a false "lost contact").
 * shortcut: iOS has no time interval, so it delivers every fix; throttle there if its battery use matters.
 * `Accuracy.High` is a provisional choice.
 */
export const expoLocationTracker: LocationTracker = {
  start: () =>
    startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Accuracy.High,
      timeInterval: SAMPLE_INTERVAL_MS,
      distanceInterval: 0,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'TRACE רושמת את המסלול שלך',
        notificationBody: 'המיקום נשלח למנהל המסע עד סיום הפעילות.',
        // A force-close ends tracking with the app (UC-S01 allows it); the commander then sees the last update.
        killServiceOnDestroy: true,
      },
    }),
  stop: async () => {
    if (await hasStartedLocationUpdatesAsync(LOCATION_TASK)) await stopLocationUpdatesAsync(LOCATION_TASK);
  },
};

/**
 * Runs the tracker only while the searcher is Searching, as the session says: it stops on pause, finish and when the
 * activity ends, so no location is taken outside search mode. Starting can fail without permission; Start Search checks it (#30).
 */
export function useLocationTracking(tracker: LocationTracker = expoLocationTracker): void {
  const tracking = useSession((s) => s.tracking);
  useEffect(() => {
    forgetLocationSent();
    if (Platform.OS === 'web') return;
    void (tracking ? tracker.start() : tracker.stop()).catch(() => undefined);
  }, [tracking, tracker]);
}
