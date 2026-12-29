import { InfoIcon, InspectIcon } from '../../components/icons';
import { ToolButton } from '../ToolButton';
import styles from './probability.module.css';

interface ProbabilityToolsProps {
  /** Hovering or tapping an area shows its chance. */
  inspecting: boolean;
  /** The heat is off: there is nothing to inspect. */
  inspectDisabled?: boolean;
  onInspectingChange: (inspecting: boolean) => void;
  /** The panel with what the map was calculated from is open. */
  detailsOpen: boolean;
  onDetailsChange: (open: boolean) => void;
}

/**
 * The two quiet controls of the probability map: inspect an area, and open the details of the calculation (UC-C23).
 * They sit at the bottom of the map's navigation column, clear of the layers panel.
 */
export function ProbabilityTools({
  inspecting,
  inspectDisabled,
  onInspectingChange,
  detailsOpen,
  onDetailsChange,
}: ProbabilityToolsProps) {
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
      <ToolButton
        large
        tipPlacement="start"
        aria-label="פרטי החישוב"
        isSelected={detailsOpen}
        onChange={onDetailsChange}
      >
        <InfoIcon />
      </ToolButton>
    </div>
  );
}
