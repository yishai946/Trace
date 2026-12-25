import { useState } from 'react';
import type { PhoneScreen } from '../phoneScreen';
/** The mission control of the phone mission screen, held by the console. */
export interface PhoneControl {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The mission can be ended now: the critical alert offers to verify and end it (UC-C16). */
  canEnd: boolean;
}

/** A row of "עוד": a screen or a panel of the open mission. */
export interface MoreRow {
  label: string;
  onOpen: () => void;
}

interface BarTogglesInput {
  onJoinOpenChange: (open: boolean) => void;
  onScreenChange: (screen: PhoneScreen) => void;
  control?: PhoneControl;
}

/**
 * What opens over the map under the phone bar: the join code, the place search and the mission control (Cm13). They share
 * that space, so opening one closes the others. The first two open from the rows of "עוד".
 */
export function useBarToggles({ onJoinOpenChange, onScreenChange, control }: BarTogglesInput) {
  const [searchOpen, setSearchOpen] = useState(false);
  const moreRows: MoreRow[] = [
    { label: 'פרטי מסע', onOpen: () => onScreenChange('details') },
    {
      label: 'קוד הצטרפות',
      onOpen: () => {
        setSearchOpen(false);
        control?.onOpenChange(false);
        onScreenChange('map');
        onJoinOpenChange(true);
      },
    },
    {
      label: 'חיפוש מקום',
      onOpen: () => {
        onScreenChange('map');
        onJoinOpenChange(false);
        control?.onOpenChange(false);
        setSearchOpen(true);
      },
    },
  ];
  return {
    searchOpen,
    moreRows,
    closeSearch: () => setSearchOpen(false),
    control: control && {
      open: control.open,
      onToggle: () => {
        if (!control.open) {
          setSearchOpen(false);
          onJoinOpenChange(false);
        }
        control.onOpenChange(!control.open);
      },
    },
  };
}
