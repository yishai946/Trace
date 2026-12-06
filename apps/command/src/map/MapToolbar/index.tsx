import { Toolbar } from 'react-aria-components';
import styles from './MapToolbar.module.css';
import { ToolButton } from '../ToolButton';

/** Select, free-form polygon, ready shapes (rectangle, circle) and the distance tool. */
export type MapTool = 'select' | 'polygon' | 'rectangle' | 'circle' | 'measure';

interface MapToolbarProps {
  tool: MapTool;
  onToolChange: (tool: MapTool) => void;
}

const MODES = [
  { tool: 'polygon', label: 'ציור חופשי', path: 'M5 6l7-3 8 5-2 10-11 2-3-8z' },
  { tool: 'rectangle', label: 'ציור מריבוע', path: 'M4 6h16v12H4z' },
  { tool: 'circle', label: 'ציור מעיגול', path: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z' },
] as const;

/**
 * Trace Console MapToolbar while a search area is being created (how to draw it, and cancel) or a distance is
 * measured (cancel only, so a touch user can leave).
 * Not shown in any other mode; the area is started from the map's "+" menu.
 */
export function MapToolbar({ tool, onToolChange }: MapToolbarProps) {
  const drawing = MODES.some((mode) => mode.tool === tool);
  if (!drawing && tool !== 'measure') return null;

  return (
    <Toolbar aria-label={drawing ? 'ציור אזור חיפוש' : 'מדידת מרחק'} className={styles.toolbar}>
      {drawing &&
        MODES.map((mode) => (
          <ToolButton
            key={mode.tool}
            aria-label={mode.label}
            isSelected={tool === mode.tool}
            onChange={(on) => on && onToolChange(mode.tool)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            >
              <path d={mode.path} />
            </svg>
          </ToolButton>
        ))}
      <ToolButton aria-label="ביטול" isSelected={false} onChange={() => onToolChange('select')}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
        </svg>
      </ToolButton>
    </Toolbar>
  );
}
