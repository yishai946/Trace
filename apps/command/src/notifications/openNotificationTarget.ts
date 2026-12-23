import type { NotificationTarget } from './types';

/** The parts of the console's navigation that a notification can lead to. */
export interface NotificationNav {
  openReport: (id: string) => void;
  openSos: () => void;
  openSighting: (id: string) => void;
  setView: (view: 'map' | 'searchers') => void;
}

/** Opens what the notification is about: the report, the SOS page, the sighting, the searchers or the map. */
export function openNotificationTarget(nav: NotificationNav, target: NotificationTarget): void {
  switch (target.view) {
    case 'reports':
      nav.openReport(target.id);
      return;
    case 'sos':
      nav.openSos();
      return;
    case 'sighting':
      nav.openSighting(target.id);
      return;
    default:
      nav.setView(target.view);
  }
}
