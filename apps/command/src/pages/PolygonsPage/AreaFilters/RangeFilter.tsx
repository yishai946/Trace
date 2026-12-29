import { Label, Slider, SliderOutput, SliderThumb, SliderTrack } from 'react-aria-components';
import { clampRange, type Range } from '../listing';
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
export function RangeFilter({ label, bounds, value, unit = '', step = 1, onChange }: RangeFilterProps) {
  const [min, max] = bounds;
  const chosen = [...clampRange(value ?? bounds, bounds)];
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
        מ־<span dir="ltr">{`${chosen[0]}${unit}`}</span> עד <span dir="ltr">{`${chosen[1]}${unit}`}</span>
      </SliderOutput>
      <SliderTrack className={styles.track}>
        {({ state }) => (
          <>
            <span
              className={styles.fill}
              style={{
                insetInlineStart: `${state.getThumbPercent(0) * 100}%`,
                inlineSize: `${(state.getThumbPercent(1) - state.getThumbPercent(0)) * 100}%`,
              }}
            />
            <SliderThumb index={0} aria-label="מ־" className={styles.thumb} />
            <SliderThumb index={1} aria-label="עד" className={styles.thumb} />
          </>
        )}
      </SliderTrack>
    </Slider>
  );
}
