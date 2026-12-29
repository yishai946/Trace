import { Label, Slider, SliderOutput, SliderThumb, SliderTrack } from 'react-aria-components';
import type { Range } from '../listing';
import styles from './AreaFilters.module.css';

interface RangeFilterProps {
  label: string;
  bounds: Range;
  /** Missing while the whole range is shown. */
  value: Range | undefined;
  unit?: string;
  /** How finely a thumb moves: shares of the probability map are often a few percent. */
  step?: number;
  onChange: (value: Range) => void;
}

/** A range with a thumb at each end; it starts over the whole of the areas' values. */
export function RangeFilter({ label, bounds: [min, max], value, unit = '', step = 1, onChange }: RangeFilterProps) {
  const chosen = [Math.max(min, value?.[0] ?? min), Math.min(max, value?.[1] ?? max)];
  return (
    <Slider
      className={styles.range}
      minValue={min}
      maxValue={max}
      step={step}
      value={chosen}
      onChange={([from = min, to = max]) => onChange([from, to])}
    >
      <Label className={styles.label}>{label}</Label>
      <SliderOutput className={styles.output}>
        <span dir="ltr">{`${chosen[0]}${unit} – ${chosen[1]}${unit}`}</span>
      </SliderOutput>
      <SliderTrack className={styles.track}>
        <SliderThumb index={0} aria-label="מ־" className={styles.thumb} />
        <SliderThumb index={1} aria-label="עד" className={styles.thumb} />
      </SliderTrack>
    </Slider>
  );
}
