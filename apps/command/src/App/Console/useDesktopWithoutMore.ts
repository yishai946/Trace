import { useEffect } from 'react';
import { consolePath } from '../../navigation/consoleRoute';
import { navigate } from '../../navigation/location';
import type { ConsoleNav } from './useConsoleNav';

/** "עוד" is a screen of the phone alone: a link to it opened on a wider window shows the map. */
export function useDesktopWithoutMore({ openId, view }: ConsoleNav, phone: boolean) {
  useEffect(() => {
    if (!phone && openId && view === 'more') {
      navigate(consolePath({ missionId: openId, view: 'map' }), { replace: true });
    }
  }, [phone, openId, view]);
}
