import type { Mission } from '@trace/schemas';
import { routes } from '../../navigation/routes';
import type { FieldNotification, MissionBaseline } from '../center';
import { missionStatusNotifications } from '../fromEvent';

/** What the phone knows of the mission now, to compare with after the next read. */
export function missionBaseline(mission: Mission): MissionBaseline {
  return { status: mission.status, lkp: mission.lkp ? JSON.stringify(mission.lkp) : null };
}

/**
 * What the commander did to the mission while the phone was away (offline, in a pocket, closed): events sent
 * meanwhile are not replayed, so the notifications are rebuilt from what changed since the phone last knew the mission
 * (UC-C15, UC-C16, UC-C17, UC-C04). Nothing when the phone knew nothing before: then there is no change to tell.
 */
export function missedMissionNotifications(
  baseline: MissionBaseline | null,
  mission: Mission,
  now: string,
): FieldNotification[] {
  if (!baseline) return [];
  const lkpChanged = !!mission.lkp && JSON.stringify(mission.lkp) !== baseline.lkp;
  const lkp: FieldNotification[] = lkpChanged
    ? [
        {
          id: `lkp@${now}`,
          kind: 'lkp',
          title: 'ה-LKP עודכן',
          text: 'המיקום החדש מסומן במפה.',
          href: routes.map,
          occurredAt: now,
        },
      ]
    : [];
  return [...missionStatusNotifications(baseline.status, mission.status, now), ...lkp];
}
