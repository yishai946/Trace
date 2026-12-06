import { OFFLINE_AFTER_MS } from '@trace/domain';
import { getBatteryLevelAsync } from 'expo-battery';
import { apiBaseUrl, apiRequest } from '../../api';
import { useSession } from '../../state/session';

/**
 * How long the same level is not sent again. The report is also the phone's heartbeat: it must come more than once
 * within {@link OFFLINE_AFTER_MS}, or a searcher who stands still (no GPS batch) would show Offline with the app in
 * the background (#520).
 * shortcut: a technical interval (half the offline threshold), not a spec value; not the low-battery threshold (UC-S04).
 */
export const BATTERY_REPORT_MS = OFFLINE_AFTER_MS / 2;

/** What the server was last told, so an unchanged level is not sent on every batch of GPS points. */
let reported: { participantId: string; missionId: string; level: number; at: number } | null = null;

/** Forgets what was reported (a new mission or participant is told apart by its ids). */
export function resetBatteryReport(): void {
  reported = null;
}

/**
 * Tells the API the phone's battery level, so the commander sees it (UC-C10, decision 13). Sent together with the GPS
 * points. An unknown level (-1) is skipped. Never throws: a failed report is sent again with the next batch.
 * `force` sends an unchanged level too: a heartbeat when the app leaves the foreground, where the live connection drops.
 */
export async function reportBattery(
  readLevel: () => Promise<number> = getBatteryLevelAsync,
  force = false,
): Promise<void> {
  const { token, missionId, participation } = useSession.getState();
  if (!token || !missionId || !participation || participation.status === 'ended') return;
  try {
    const fraction = await readLevel();
    if (!(fraction >= 0)) return;
    const level = Math.round(fraction * 100);
    // Kept before sending, so the searcher is warned without a connection too (UC-S04).
    useSession.getState().setBatteryLevel(level);
    const now = Date.now();
    if (
      !force &&
      reported?.participantId === participation.id &&
      reported.missionId === missionId &&
      reported.level === level &&
      now - reported.at < BATTERY_REPORT_MS
    )
      return;
    await apiRequest(`/missions/${missionId}/participation/battery`, {
      baseUrl: apiBaseUrl,
      token,
      method: 'PUT',
      body: { level, measuredAt: new Date(now).toISOString() },
    });
    reported = { participantId: participation.id, missionId, level, at: now };
  } catch {
    // The next batch tries again.
  }
}
