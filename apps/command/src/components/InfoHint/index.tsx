import { useState } from 'react';
import { Tooltip, TooltipTrigger } from 'react-aria-components';
import { Button } from '../Button';
import { InfoIcon } from '../icons';
import styles from './InfoHint.module.css';

/** An "i" beside a term: its explanation shows on hover and focus, and on a tap, which has neither. */
export function InfoHint({ label, children }: { label: string; children: string }) {
  const [open, setOpen] = useState(false);
  return (
    <TooltipTrigger delay={200} closeDelay={0} isOpen={open} onOpenChange={setOpen} shouldCloseOnPress={false}>
      <Button variant="icon" className={styles.hint} aria-label={label} onPress={() => setOpen(true)}>
        <InfoIcon />
      </Button>
      <Tooltip className={styles.tooltip} offset={8}>
        {children}
      </Tooltip>
    </TooltipTrigger>
  );
}
