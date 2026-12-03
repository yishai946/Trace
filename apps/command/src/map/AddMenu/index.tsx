import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import styles from './AddMenu.module.css';

interface AddMenuProps {
  /** Starts adding a sighting. Without it that item is disabled: offline, or an ended mission. */
  onSighting?: () => void;
  /** Opens the rally point panel to place a new one. */
  onRallyPoint?: () => void;
  /** Starts adding a sighting that becomes the last-seen point (LKP). */
  onLastSeen?: () => void;
}

/** The floating "+" at the corner of the map: a menu of what the commander can put on it (UC-C04, UC-C05). */
export function AddMenu({ onSighting, onRallyPoint, onLastSeen }: AddMenuProps) {
  const actions = [
    { id: 'sighting', label: 'תצפית חדשה', run: onSighting },
    { id: 'rally', label: 'נקודת כינוס חדשה', run: onRallyPoint },
    { id: 'lastSeen', label: 'נקודה אחרונה שנראה חדשה', run: onLastSeen },
  ];
  return (
    <MenuTrigger>
      <Button className={styles.trigger} aria-label="הוסף למפה" isDisabled={actions.every((a) => !a.run)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </Button>
      <Popover className={styles.popover} placement="top start" offset={8}>
        <Menu
          className={styles.menu}
          aria-label="הוספה למפה"
          onAction={(id) => actions.find((a) => a.id === id)?.run?.()}
        >
          {actions.map((action) => (
            <MenuItem key={action.id} id={action.id} className={styles.item} isDisabled={!action.run}>
              {action.label}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
