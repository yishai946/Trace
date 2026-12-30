import type { ProbabilityView } from '@trace/map';
import { InfoIcon, RefreshIcon } from '../../components/icons';
import { Button } from '../../components/Button';
import { Checkbox, CheckboxGroup, Label, Slider, SliderOutput, SliderThumb, SliderTrack } from 'react-aria-components';
import styles from './MapLayersControl.module.css';

export interface ProbabilityControl {
  view: ProbabilityView;
  onChange: (view: ProbabilityView) => void;
  /** Opens the details of the calculation (UC-C24); absent while there is no map to explain. */
  onDetails?: () => void;
  /** Calculates the map again now; absent where that cannot be asked for. */
  onRecalculate?: () => void;
  /** Such a calculation is running. */
  recalculating?: boolean;
}

const LAYERS = [
  { key: 'heat', name: 'מפת הסתברות' },
  { key: 'containment', name: 'גבולות הסתברות' },
] as const;

/** The probability map's own layers: the heat and the lines around its areas, and how opaque the heat is (UC-C23). */
export function ProbabilityToggles(props: ProbabilityControl) {
  const { view, onChange, onDetails, onRecalculate, recalculating } = props;
  const on = LAYERS.filter(({ key }) => view[key]).map(({ key }) => key);
  return (
    <div className={styles.group}>
      <CheckboxGroup
        className={styles.group}
        value={on}
        onChange={(keys) =>
          onChange({ ...view, heat: keys.includes('heat'), containment: keys.includes('containment') })
        }
      >
        <Label className={styles.label}>עדיפות חיפוש</Label>
        {LAYERS.map(({ key, name }) => (
          <div key={key} className={styles.row}>
            <Checkbox value={key} className={styles.check}>
              <span className={styles.box} aria-hidden="true" />
              {name}
            </Checkbox>
            {key === 'heat' && (
              <div className={styles.actions}>
                {onRecalculate && (
                  <Button variant="icon" aria-label="חשב מחדש" isDisabled={recalculating} onPress={onRecalculate}>
                    <RefreshIcon />
                  </Button>
                )}
                {onDetails && (
                  <Button variant="icon" aria-label="פרטי החישוב" onPress={onDetails}>
                    <InfoIcon />
                  </Button>
                )}
              </div>
            )}
          </div>
        ))}
      </CheckboxGroup>
      <Slider
        className={styles.slider}
        minValue={0.1}
        maxValue={1}
        step={0.05}
        value={view.opacity}
        isDisabled={!view.heat}
        onChange={(opacity) => onChange({ ...view, opacity })}
      >
        <Label className={styles.label}>שקיפות</Label>
        <SliderOutput className={styles.output}>{() => `${Math.round(view.opacity * 100)}%`}</SliderOutput>
        <SliderTrack className={styles.track}>
          <SliderThumb className={styles.sliderThumb} />
        </SliderTrack>
      </Slider>
    </div>
  );
}
