import type { Participant } from '@trace/schemas';
import { Menu, MenuItem, MenuTrigger, Popover, Separator } from 'react-aria-components';
import { useRef, useState } from 'react';
import styles from './SearchersPage.module.css';
import { Button } from '../../components/Button';
import { MoreVerticalIcon } from '../../components/icons';
import { EndConfirm } from '../../mission/EndConfirm';

/**
 * The "⋮" menu of a searcher row (wireframe Cd08): the searcher's details and, set apart, the destructive "הוצא מהמסע…",
 * which keeps its confirmation (UC-C18) but no longer sits in every row.
 */
export function RowMenu({
  participant,
  onOpen,
  onShowOnMap,
  onEnd,
}: {
  participant: Participant;
  onOpen?: (participantId: string) => void;
  /** Without it, or without a known position, the item is left out / disabled. */
  onShowOnMap?: (participantId: string) => void;
  onEnd?: (participantId: string) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <MenuTrigger>
        <Button ref={triggerRef} variant="icon" aria-label={`עוד פעולות ל${participant.name}`}>
          <MoreVerticalIcon />
        </Button>
        <Popover className={styles.popover} placement="bottom end">
          <Menu
            className={styles.menu}
            aria-label={`פעולות ל${participant.name}`}
            onAction={(key) => {
              if (key === 'details') onOpen?.(participant.id);
              if (key === 'map') onShowOnMap?.(participant.id);
              if (key === 'end') setConfirming(true);
            }}
          >
            {onOpen && (
              <MenuItem id="details" className={styles.item}>
                פרטי מחפש
              </MenuItem>
            )}
            {onShowOnMap && (
              <MenuItem id="map" className={styles.item} isDisabled={!participant.position}>
                הצג במפה
              </MenuItem>
            )}
            {onOpen && <Separator className={styles.separator} />}
            <MenuItem id="end" className={`${styles.item} ${styles.danger}`} isDisabled={!onEnd}>
              הוצא מהמסע…
            </MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>
      <EndConfirm
        participant={participant}
        triggerRef={triggerRef}
        isOpen={confirming}
        onOpenChange={setConfirming}
        onEnd={onEnd}
      />
    </>
  );
}
