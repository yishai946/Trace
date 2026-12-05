import { SIGHTING_SOURCES } from '@trace/domain';
import type { SightingSource } from '@trace/schemas';
import { Label, Radio, RadioGroup } from 'react-aria-components';
import { choose } from '../../../choose';
import styles from './AddSighting.module.css';

export const SOURCE_FIELD_LABEL: Record<SightingSource, string> = { self: 'אני', witness: 'עד ראייה' };

interface SourceFieldProps {
  value: SightingSource | null;
  onChange: (value: SightingSource | null) => void;
  error?: string;
}

/** Who saw the missing person: a required choice, so a radio group with the segmented-tabs look. */
export function SourceField({ value, onChange, error }: SourceFieldProps) {
  return (
    <>
      <RadioGroup
        className={styles.field}
        orientation="horizontal"
        value={value}
        onChange={(next) => onChange(choose(SIGHTING_SOURCES, next, null))}
        isInvalid={!!error}
      >
        <Label className={styles.label}>
          מי ראה? <span className={styles.meta}>חובה</span>
        </Label>
        <div className={styles.seg}>
          {SIGHTING_SOURCES.map((source) => (
            <Radio key={source} value={source} className={styles.segOption}>
              {SOURCE_FIELD_LABEL[source]}
            </Radio>
          ))}
        </div>
      </RadioGroup>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}
