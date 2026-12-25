import { useState } from 'react';
import { Tooltip, TooltipTrigger } from 'react-aria-components';
import { Button } from '../../../components/Button';
import tip from '../../../components/Tip/Tip.module.css';
import styles from '../MissionControlPanel.module.css';

/** One greyed way to end. Hovering, focusing or pressing it says why it cannot be used. */
export function BlockedButton({ label, reason }: { label: string; reason: string }) {
  const [open, setOpen] = useState(false);
  return (
    <TooltipTrigger isOpen={open} onOpenChange={setOpen} delay={300} closeDelay={0}>
      {/* Not `isDisabled`: a disabled button takes no hover or press. */}
      <Button aria-disabled="true" className={`${styles.endButton} ${styles.blocked}`} onPress={() => setOpen(true)}>
        {label}
      </Button>
      <Tooltip className={`${tip.tooltip} ${styles.blockedReason}`} placement="top" offset={8}>
        {reason}
      </Tooltip>
    </TooltipTrigger>
  );
}
