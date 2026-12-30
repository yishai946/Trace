import { InspectIcon } from '../../components/icons';
import { ToolButton } from '../ToolButton';
import styles from './probability.module.css';

interface ProbabilityToolsProps {
  /** Hovering or tapping an area shows its chance. */
  inspecting: boolean;
  /** The heat is off: there is nothing to inspect. */
  inspectDisabled?: boolean;
  onInspectingChange: (inspecting: boolean) => void;
}

/** The probability map's tool in the map's navigation column: inspect the chance of an area (UC-C23). */
export function ProbabilityTools({ inspecting, inspectDisabled, onInspectingChange }: ProbabilityToolsProps) {
  return (
    <div className={styles.tools} role="group" aria-label="כלי מפת ההסתברות">
      <ToolButton
        large
        tipPlacement="start"
        aria-label="בדיקת אזור"
        isSelected={inspecting}
        isDisabled={inspectDisabled}
        onChange={onInspectingChange}
      >
        <InspectIcon />
      </ToolButton>
    </div>
  );
}
