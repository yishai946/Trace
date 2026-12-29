import { useState } from 'react';
import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import styles from './AddMenu.module.css';

interface AddMenuProps {
  /** Starts drawing a search area (free-hand by default). Without it that item is disabled. */
  onSearchArea?: () => void;
  /** Starts adding a sighting. Without it that item is disabled: offline, or an ended mission. */
  onSighting?: () => void;
  /** Starts measuring a distance on the map. */
  onMeasure?: () => void;
  /** Opens the division into search areas, by probability or smart. Disabled while there is no map. */
  onSmartSplit?: () => void;
}

const ICONS = {
  searchArea: 'M5 6l7-3 8 5-2 10-11 2-3-8z',
  sighting: 'M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10zM12 8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  smartSplit: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  measure: 'M3 15l12-12 6 6-12 12zM8 10l2 2M11 7l2 2M5 13l2 2',
} as const;

/** A window so short that even under the grouped navigation there is no room above the button: the menu opens beside it. */
export const SHORT_ADD_MENU_QUERY = '(height < 540px) and (width > 768px)';

const GAP = 8;
/** The height of the menu's four items, before it is open and can be measured. */
const MENU_HEIGHT = 140;

/**
 * How far beside the button the sideways menu starts. Where the menu would reach up to the navigation, it starts past
 * that column, which reaches further in than the button.
 */
function clearOfNav(button: Element | null): number {
  const nav = document.querySelector('[data-mission-nav]');
  if (!button || !nav) return GAP;
  const own = button.getBoundingClientRect();
  const column = nav.getBoundingClientRect();
  return own.bottom - MENU_HEIGHT < column.bottom ? Math.max(0, own.left - column.left) + GAP : GAP;
}

/** The floating "+" at the corner of the map: a menu of what the commander can put on it (UC-C04). */
export function AddMenu({ onSearchArea, onSighting, onMeasure, onSmartSplit }: AddMenuProps) {
  const actions: { id: keyof typeof ICONS; label: string; run: (() => void) | undefined }[] = [
    { id: 'searchArea', label: 'הוסף אזור חיפוש', run: onSearchArea },
    { id: 'smartSplit', label: 'חלוקה לאזורי חיפוש', run: onSmartSplit },
    { id: 'sighting', label: 'תצפית חדשה', run: onSighting },
    { id: 'measure', label: 'הוסף מד מרחק', run: onMeasure },
  ];
  const sideways = useMediaQuery(SHORT_ADD_MENU_QUERY);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  return (
    <MenuTrigger>
      <Button
        ref={setButton}
        className={styles.trigger}
        aria-label="הוסף למפה"
        isDisabled={actions.every((a) => !a.run)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </Button>
      <Popover
        className={styles.popover}
        placement={sideways ? 'left bottom' : 'top start'}
        offset={sideways ? clearOfNav(button) : GAP}
      >
        <Menu
          className={styles.menu}
          aria-label="הוספה למפה"
          onAction={(id) => actions.find((a) => a.id === id)?.run?.()}
        >
          {actions.map((action) => (
            <MenuItem key={action.id} id={action.id} className={styles.item} isDisabled={!action.run}>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              >
                <path d={ICONS[action.id]} />
              </svg>
              {action.label}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
