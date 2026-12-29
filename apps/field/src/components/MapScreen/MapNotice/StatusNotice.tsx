import { useRouter } from 'expo-router';
import type { MapStatus } from '../../../mission/mapStatus';
import { openScreen } from '../../../navigation/navigate';
import { routes } from '../../../navigation/routes';
import { NoticeCard, type NoticeCardProps } from './NoticeCard';

/** Why the map cannot show the mission area: no server, signed out, no mission, loading or failed. */
export function StatusNotice({ status, onRetry }: { status: MapStatus; onRetry: () => void }) {
  const router = useRouter();
  const notices: Record<MapStatus, NoticeCardProps> = {
    'no-api': { title: 'כתובת השרת לא מוגדרת: חסר EXPO_PUBLIC_API_URL' },
    'signed-out': {
      title: 'לא בוצעה כניסה לחשבון',
      action: { label: 'כניסה', onPress: () => router.replace(routes.login) },
    },
    'no-mission': {
      title: 'לא בוצעה הצטרפות למסע',
      action: { label: 'הצטרף למסע', onPress: () => openScreen(router, routes.join) },
    },
    loading: { title: 'טוען את אזור המסע…' },
    error: { title: 'לא ניתן לטעון את אזור המסע', action: { label: 'נסה שוב', onPress: onRetry } },
  };
  return <NoticeCard {...notices[status]} />;
}
