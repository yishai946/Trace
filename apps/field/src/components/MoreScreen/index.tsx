import { useRouter } from 'expo-router';
import { useSearcherProfile } from '../../auth';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { useSession } from '../../state/session';
import { FinishActivity } from '../FinishActivity';
import { Screen } from '../Screen';
import { SignOut } from '../SignOut';
import { ThemeChoice } from '../ThemeChoice';
import { MenuRow } from '../MenuRow';
import { OfflineRow } from './OfflineRow';

/**
 * Fm16 "עוד": my missions, my profile (UC-F18), the saved offline data (UC-F03), the theme, sign-out and, set apart at
 * the bottom, Finish Activity (UC-F15).
 */
export function MoreScreen() {
  const router = useRouter();
  const name = useSearcherProfile().data?.name;
  const participation = useSession((s) => s.participation);
  const callsign = participation ? `קריאה ${participation.callsign}` : null;
  const subtitle = [name, callsign].filter(Boolean).join(', ');
  const active = !!participation && participation.status !== 'ended';

  return (
    <Screen
      title="עוד"
      subtitle={subtitle || undefined}
      tabbed
      footer={
        active ? (
          <FinishActivity variant="dangerOutline" onBackToMission={() => router.navigate(routes.map)} />
        ) : undefined
      }
    >
      <MenuRow
        icon="history"
        title="המסעות שלי"
        detail="הנוכחי, היסטוריה, הצטרפות"
        onPress={() => openScreen(router, routes.myMissions)}
      />
      <MenuRow
        icon="person"
        title="הפרופיל שלי"
        detail="כושר, ניסיון, מיומנויות, ציוד"
        onPress={() => openScreen(router, routes.profile)}
      />
      <OfflineRow />
      <ThemeChoice />
      <SignOut variant="ghost" />
    </Screen>
  );
}
