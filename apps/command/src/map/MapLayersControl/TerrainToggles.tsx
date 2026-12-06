import type { TerrainOptions } from '@trace/map';
import { Checkbox, CheckboxGroup, Label } from 'react-aria-components';
import styles from './MapLayersControl.module.css';

const LAYERS: readonly { key: keyof TerrainOptions; name: string }[] = [
  { key: 'hillshade', name: 'הצללת תבליט' },
  { key: 'contours', name: 'קווי גובה' },
  { key: 'terrain3d', name: 'תלת-ממד' },
];

interface TerrainTogglesProps {
  terrain: TerrainOptions;
  onChange: (terrain: TerrainOptions) => void;
}

/** The relief layers drawn over the map style: shading, contour lines and 3D terrain. */
export function TerrainToggles({ terrain, onChange }: TerrainTogglesProps) {
  const on = LAYERS.filter(({ key }) => terrain[key]).map(({ key }) => key);
  return (
    <CheckboxGroup
      className={styles.group}
      value={on}
      onChange={(keys) =>
        onChange({
          hillshade: keys.includes('hillshade'),
          contours: keys.includes('contours'),
          terrain3d: keys.includes('terrain3d'),
        })
      }
    >
      <Label className={styles.label}>תבליט</Label>
      {LAYERS.map(({ key, name }) => (
        <Checkbox key={key} value={key} className={styles.check}>
          <span className={styles.box} aria-hidden="true" />
          {name}
        </Checkbox>
      ))}
    </CheckboxGroup>
  );
}
