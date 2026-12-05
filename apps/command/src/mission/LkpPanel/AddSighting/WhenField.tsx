import { ToggleButton, ToggleButtonGroup } from 'react-aria-components';
import { DateTimeField } from '../../../components/DateTimeField';
import styles from './AddSighting.module.css';
import { observedAtLabel, WHEN_CHIPS, type WhenId } from './whenOptions';

interface WhenFieldProps {
  when: WhenId;
  /** What the sighting time reads right now, for a chip or the exact entry. */
  resolved: string;
  exact: string;
  onChange: (when: WhenId) => void;
  onExactChange: (value: string) => void;
  error?: string;
}

/** When it was seen: quick chips for the common cases, and an exact date and time when they do not fit. */
export function WhenField({ when, resolved, exact, onChange, onExactChange, error }: WhenFieldProps) {
  const options = [...WHEN_CHIPS, { id: 'exact' as const, label: 'זמן מדויק' }];
  return (
    <div className={styles.field}>
      <span className={styles.label} id="when-label">
        מתי נראה?
      </span>
      <ToggleButtonGroup
        aria-labelledby="when-label"
        className={styles.chips}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[when]}
        onSelectionChange={(keys) => {
          const [next] = keys;
          const known = options.find((o) => o.id === next);
          if (known) onChange(known.id);
        }}
      >
        {options.map((option) => (
          <ToggleButton key={option.id} id={option.id} className={styles.chip}>
            {option.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {when === 'exact' ? (
        <DateTimeField label="זמן התצפית" value={exact} onChange={onExactChange} isInvalid={!!error} />
      ) : (
        <p className={styles.hint}>
          הזמן שיישמר: <span className={styles.num}>{observedAtLabel(resolved)}</span>
        </p>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
