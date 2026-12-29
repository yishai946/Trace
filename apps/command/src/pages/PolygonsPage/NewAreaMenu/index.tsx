import { Menu, MenuItem, MenuTrigger, Popover, Text } from 'react-aria-components';
import { Button } from '../../../components/Button';
import { PlusIcon } from '../../../components/icons';
import styles from './NewAreaMenu.module.css';

/** The two ways to add areas, each of which opens the map; missing once the mission ended. */
export interface NewAreaActions {
  /** Missing without a connection. */
  onDraw?: () => void;
  /** Missing without a connection, or while there is no probability map to divide by. */
  onDivide?: () => void;
}

/** "אזור חדש" on the search areas page: draw one by hand, or divide the search into areas. */
export function NewAreaMenu({ onDraw, onDivide, compact }: NewAreaActions & { compact?: boolean }) {
  return (
    <MenuTrigger>
      <Button
        variant={compact ? 'icon' : 'primary'}
        size={compact ? 'md' : 'sm'}
        aria-label="אזור חדש"
        isDisabled={!onDraw && !onDivide}
      >
        <PlusIcon />
        {!compact && 'אזור חדש'}
      </Button>
      <Popover className={styles.popover} placement="bottom end">
        <Menu
          className={styles.menu}
          aria-label="אזור חיפוש חדש"
          disabledKeys={[...(onDraw ? [] : ['draw']), ...(onDivide ? [] : ['divide'])]}
          onAction={(key) => (key === 'draw' ? onDraw : onDivide)?.()}
        >
          <MenuItem id="draw" className={styles.item} textValue="ציור ידני">
            <Text slot="label">ציור ידני</Text>
            <Text slot="description" className={styles.description}>
              מציירים את הגבול על המפה
            </Text>
          </MenuItem>
          <MenuItem id="divide" className={styles.item} textValue="חלוקה לאזורי חיפוש">
            <Text slot="label">חלוקה לאזורי חיפוש</Text>
            <Text slot="description" className={styles.description}>
              {onDivide ? 'חלוקה חכמה או לפי הסתברות' : 'זמין כשיש מפת הסתברות'}
            </Text>
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
