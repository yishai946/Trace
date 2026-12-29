import type { MissionPolygon } from '@trace/schemas';
import { LOCATED_WAITING, type MapWarning } from '../../../mission/mapWarning';
import { NoticeCard } from './NoticeCard';
import { OutsideNotice } from './OutsideNotice';

interface WarningNoticeProps {
  warning: MapWarning;
  /** The searcher's own polygon. */
  polygon: MissionPolygon | undefined;
  onDismiss: () => void;
}

/** One warning over the map. Only a low battery can be closed: the others stay until they are solved. */
export function WarningNotice({ warning, polygon, onDismiss }: WarningNoticeProps) {
  const dismiss = { label: 'הבנתי', onPress: onDismiss };
  switch (warning) {
    case 'outside':
      return <OutsideNotice polygon={polygon} />;
    case 'locatedWaiting':
      return (
        <NoticeCard
          tone="warning"
          icon="alert"
          title={LOCATED_WAITING}
          detail="הדיווח יישלח אוטומטית כשהחיבור יחזור."
        />
      );
    case 'gpsLost':
      return (
        <NoticeCard
          tone="warning"
          icon="alert"
          title="אין GPS, המסלול לא נרשם"
          detail="הפעל את שירותי המיקום בטלפון."
        />
      );
    case 'lowBattery':
      return (
        <NoticeCard
          tone="warning"
          icon="battery"
          title="הסוללה נמוכה"
          detail="חבר מטען או חזור לנקודת הכינוס."
          action={dismiss}
        />
      );
  }
}
