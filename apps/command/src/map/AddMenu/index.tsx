import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import { useSidewaysMenu } from './useSidewaysMenu';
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

/** The floating "+" at the corner of the map: a menu of what the commander can put on it (UC-C04). */
export function AddMenu({ onSearchArea, onSighting, onMeasure, onSmartSplit }: AddMenuProps) {
  const actions: { id: keyof typeof ICONS; label: string; run: (() => void) | undefined }[] = [
    { id: 'searchArea', label: 'הוסף אזור חיפוש', run: onSearchArea },
    { id: 'smartSplit', label: 'חלוקה לאזורי חיפוש', run: onSmartSplit },
    { id: 'sighting', label: 'תצפית חדשה', run: onSighting },
    { id: 'measure', label: 'הוסף מד מרחק', run: onMeasure },
  ];
  const { triggerRef, onOpenChange, placement, offset } = useSidewaysMenu();
  return (
    <MenuTrigger onOpenChange={onOpenChange}>
      <Button
        ref={triggerRef}
        className={styles.trigger}
        aria-label="הוסף למפה"
        isDisabled={actions.every((a) => !a.run)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </Button>
      <Popover className={styles.popover} placement={placement} offset={offset}>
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
