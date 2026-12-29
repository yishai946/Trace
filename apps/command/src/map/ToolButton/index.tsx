import type { ReactNode } from 'react';
import { ToggleButton, type Placement, type ToggleButtonProps } from 'react-aria-components';
import { Tip } from '../../components/Tip';
import styles from './ToolButton.module.css';

export interface ToolButtonProps extends Omit<ToggleButtonProps, 'children' | 'className'> {
  /** Icon-only buttons need a label for screen readers. */
  'aria-label': string;
  children: ReactNode;
  /** The larger map control size. */
  large?: boolean;
  tipPlacement?: Placement;
}

/** Trace Console icon button with a pressed state (MapToolbar tools). */
export function ToolButton({ large, tipPlacement, ...props }: ToolButtonProps) {
  return (
    <Tip label={props['aria-label']} placement={tipPlacement}>
      <ToggleButton {...props} className={`${styles.tool} ${large ? styles.large : ''}`} />
    </Tip>
  );
}
