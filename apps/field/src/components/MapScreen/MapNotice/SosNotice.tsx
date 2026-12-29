import type { Sos } from '@trace/schemas';
import { useRouter } from 'expo-router';
import { isolate, ltr, RLM } from '../../../i18n/rtl';
import { formatTime } from '../../../mission/missionArea';
import { openScreen } from '../../../navigation/navigate';
import { routes } from '../../../navigation/routes';
import { NoticeCard } from './NoticeCard';

/** The searcher's own SOS is active: who got it and since when, one tap from its details and closing (UC-F13). */
export function SosNotice({ sos }: { sos: Sos }) {
  const router = useRouter();
  const to = sos.polygon ? `למנהל ולמחפשים בפוליגון ${isolate(sos.polygon.name)}` : 'למנהל';
  return (
    <NoticeCard
      tone="danger"
      icon="sos"
      title={`${RLM}SOS פעיל`}
      detail={`נשלח ${to}, ${ltr(formatTime(sos.activatedAt))}`}
      action={{
        label: 'פרטים',
        accessibilityLabel: 'פרטי ה-SOS וסגירתו',
        onPress: () => openScreen(router, routes.sos),
      }}
    />
  );
}
