import type { ProbabilityBasis } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../../components/Button';
import { ModalDialog } from '../../../components/ModalDialog';
import styles from './TransitionNotice.module.css';

const TITLE = 'אזור מעבר בין אקלים ממוזג ליבש';

/** What a commander has already been told: the point, the profile and the two climates of the zone. */
function keyOf(basis: ProbabilityBasis): string {
  const { lkp, category, terrainType, transition } = basis;
  return ['trace.transition-notice', lkp.position.join(','), category, terrainType, transition?.alternate.climate].join(
    '|',
  );
}

function wasSeen(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function remember(key: string): void {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // Private mode: the notice may come back after a reload, which is harmless.
  }
}

/**
 * Tells the commander, once per last known point and profile, that the point lies where the temperate and the dry
 * climate meet and that the map joins both (UC-C24, #884). A recalculation that keeps the point and the profile does
 * not ask again; the details panel keeps saying it.
 */
export function TransitionNotice({ basis }: { basis: ProbabilityBasis | undefined }) {
  const [closed, setClosed] = useState<string | null>(null);
  if (!basis?.transition) return null;
  const key = keyOf(basis);
  if (closed === key || wasSeen(key)) return null;
  const close = () => {
    remember(key);
    setClosed(key);
  };
  return (
    <ModalDialog isOpen role="alertdialog" layer="alert" title={TITLE} onClose={close}>
      <p className={styles.text}>הנקודה האחרונה הידועה נמצאת בין אקלים ממוזג ליבש, ולכן המפה משלבת את שתי הטבלאות.</p>
      <div className={styles.actions}>
        <Button variant="primary" autoFocus onPress={close}>
          הבנתי
        </Button>
      </div>
    </ModalDialog>
  );
}
