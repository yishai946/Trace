import { useEffect, useRef } from 'react';
import { focusMap } from '../../map/focusMap';
import { BasisPanel, type ProbabilityInfo } from '../../map/probability';
import styles from '../App.module.css';

/**
 * The details of the calculation where the other panels show. The focus moves into them as they open and on to the map
 * as they close, by their button or by Escape.
 */
export function BasisSlot({ info, onClose }: { info: ProbabilityInfo; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const close = () => {
    focusMap();
    onClose();
  };
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={`${styles.inspector} ${styles.scrolling}`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        close();
      }}
    >
      <BasisPanel info={info} onClose={close} />
    </div>
  );
}
