import type { Participant } from '@trace/schemas';
import { Menu, MenuItem, MenuTrigger, Popover, Separator } from 'react-aria-components';
import { useRef, useState } from 'react';
import styles from './SearchersPage.module.css';
import { Button } from '../../components/Button';
import { MoreIcon } from '../../components/icons';
import { EndConfirm } from './EndConfirm';

/**
 * The "⋯" menu of a searcher row (wireframe Cd08): the searcher's details and, set apart, the destructive "סיים השתתפות…",
 * which keeps its confirmation (UC-C18) but no longer sits in every row.
 */
export function RowMenu({
  participant,
  onOpen,
  onEnd,
}: {
  participant: Participant;
  onOpen?: (participantId: string) => void;
  onEnd?: (participantId: string) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <MenuTrigger>
        <Button ref={triggerRef} variant="icon" aria-label={`עוד פעולות ל${participant.name}`}>
          <MoreIcon />
        </Button>
        <Popover className={styles.popover} placement="bottom end">
          <Menu
            className={styles.menu}
            aria-label={`פעולות ל${participant.name}`}
            onAction={(key) => {
              if (key === 'details') onOpen?.(participant.id);
              if (key === 'end') setConfirming(true);
            }}
          >
            {onOpen && (
              <MenuItem id="details" className={styles.item}>
                פרטי מחפש
              </MenuItem>
            )}
            {onOpen && <Separator className={styles.separator} />}
            <MenuItem id="end" className={`${styles.item} ${styles.danger}`} isDisabled={!onEnd}>
              סיים השתתפות…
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
