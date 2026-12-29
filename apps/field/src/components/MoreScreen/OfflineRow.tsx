import { ltr } from '../../i18n/rtl';
import { useOfflinePackage } from '../../offline/useOfflinePackage';
import { MenuRow } from '../MenuRow';

/** The state of the data saved for work without a connection (UC-F03); a cut-off download can be retried here. */
export function OfflineRow() {
  const { status, progress, retry } = useOfflinePackage();
  // Nothing is known yet, or there is no mission to save.
  if (status === 'checking') return null;
  const detail = {
    ready: 'מוכן, כולל מפת האזור',
    downloading: `בהורדה, ${ltr(`${progress.percent}%`)}`,
    interrupted: 'ההורדה נקטעה. הקש כדי לנסות שוב',
  }[status];
  return (
    <MenuRow
      icon="download"
      title="מידע ללא חיבור"
      detail={detail}
      onPress={status === 'interrupted' ? retry : undefined}
    />
  );
}
