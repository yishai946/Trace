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
export function NewAreaMenu({ onDraw, onDivide }: NewAreaActions) {
  return (
    <MenuTrigger>
      <Button variant="primary" size="sm" isDisabled={!onDraw && !onDivide}>
        <PlusIcon />
        אזור חדש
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
              {onDraw && !onDivide ? 'אין עדיין מפת הסתברות' : 'חלוקה חכמה או לפי הסתברות'}
            </Text>
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
