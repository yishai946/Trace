import { useEffect, useRef } from 'react';
import { BasisPanel, type ProbabilityInfo } from '../../map/probability';
import styles from '../App.module.css';

/** The details of the calculation where the other panels show; the focus moves into them as they open. */
export function BasisSlot({ info, onClose }: { info: ProbabilityInfo; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} tabIndex={-1} className={`${styles.inspector} ${styles.scrolling}`}>
      <BasisPanel info={info} onClose={onClose} />
    </div>
  );
}
