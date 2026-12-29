import { useState } from 'react';
import type { SheetTab } from '../MissionSheet';
import type { MissionTab } from '../MissionTabBar';
import { PHONE_SCREENS, type PhoneScreen } from '../phoneScreen';

/** The sheet's tab and height, and what the bottom tab bar does and marks. */
export function useSheetTabs(
  screen: PhoneScreen,
  onScreenChange: (screen: PhoneScreen | 'searchers') => void,
  /** The searchers were asked for, e.g. by a Timeline link: the sheet shows its searchers tab. */
  searchersRequested = false,
) {
  const [tab, setTab] = useState<SheetTab>('alerts');
  const [expanded, setExpanded] = useState(true);
  // Adjusted while rendering, when the request changes (no effect needed).
  const [requested, setRequested] = useState(false);
  if (requested !== searchersRequested) {
    setRequested(searchersRequested);
    if (searchersRequested) {
      setTab('searchers');
      setExpanded(true);
    } else if (tab === 'searchers') {
      setTab('alerts');
    }
  }

  const navigate = (next: MissionTab) => {
    const target = PHONE_SCREENS.find((s) => s === next);
    if (target) {
      onScreenChange(target);
      return;
    }
    setTab(next === 'searchers' ? 'searchers' : 'alerts');
    setExpanded(true);
    // The searchers have an address of their own, so the browser's back returns from them.
    onScreenChange(next === 'searchers' ? 'searchers' : 'map');
  };
  // The sheet's own reports tab lists them in the sheet, so it keeps "לוח" marked.
  const current = (): MissionTab | null => {
    if (screen === 'notifications' || screen === 'details' || screen === 'timeline' || screen === 'more') return null;
    // The Sightings screen opens from the Reports screen and keeps its tab marked.
    if (screen === 'sightings') return 'reports';
    if (screen !== 'map') return screen;
    return tab === 'searchers' ? 'searchers' : 'board';
  };
  /** The sheet's own tabs: the searchers one is a screen, so moving to it or off it changes the address. */
  const selectTab = (next: SheetTab) => {
    setTab(next);
    if (screen === 'map' && (next === 'searchers') !== searchersRequested) {
      onScreenChange(next === 'searchers' ? 'searchers' : 'map');
    }
  };
  return { tab, setTab: selectTab, expanded, setExpanded, navigate, current: current() };
}
