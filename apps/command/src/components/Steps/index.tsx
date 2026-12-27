import { CheckIcon } from '../icons';
import styles from './Steps.module.css';

interface StepsProps {
  /** The names of the steps, three at most (Trace Console Steps). */
  steps: readonly string[];
  /** The step being done now, counted from 1. The ones before it show as done. */
  current: number;
  label: string;
}

/** Trace Console Steps: a short flow with a marker per step. The steps are not links; the flow's buttons move between them. */
export function Steps({ steps, current, label }: StepsProps) {
  return (
    <ol className={styles.steps} aria-label={label}>
      {steps.map((name, index) => {
        const number = index + 1;
        const state = number < current ? 'done' : number === current ? 'on' : 'next';
        return (
          <li key={name} className={styles.item} data-state={state}>
            <span className={styles.step} aria-current={state === 'on' ? 'step' : undefined}>
              <span className={styles.marker}>{state === 'done' ? <CheckIcon /> : number}</span>
              {name}
            </span>
            {number < steps.length && <span className={styles.sep} aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
