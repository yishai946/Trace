import { outOfPolygonMessage } from '@trace/domain';
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { useAlerts } from '../alerts';
import { routes } from '../navigation/routes';
import { useSession } from '../state/session';
import { useMissionPolygons } from './queries';

/**
 * The map itself warns a searcher who left their polygon (UC-S04), with the way back. The server's message says the
 * same, so on the map its alert is withdrawn (#1210); it stays in the messages, and is shown on the other screens.
 */
export function useWithdrawOutsideAlert(): void {
  const onMap = usePathname() === routes.map;
  const outside = useSession((s) => s.outsidePolygon);
  const polygonId = useSession((s) => s.participation?.polygonId);
  const name = useMissionPolygons().data?.find((p) => p.id === polygonId)?.name;
  const text = name === undefined ? null : outOfPolygonMessage(name);
  const raised = useAlerts((s) => s.alerts.some((alert) => alert.text === text));
  useEffect(() => {
    if (onMap && outside && raised && text) useAlerts.getState().dismissText(text);
  }, [onMap, outside, raised, text]);
}
