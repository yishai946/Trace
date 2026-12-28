import { Label, Radio, RadioGroup } from 'react-aria-components';
import styles from './SmartSplitPanel.module.css';

interface ChoiceGroupProps {
  label: string;
  /** The value of the selected choice, or null for none. */
  value: number | null;
  choices: readonly { value: number | null; text: string }[];
  onChange: (value: number | null) => void;
  disabled?: boolean;
}

/** A row of choices, one selected (the same chips as the recommended-area levels). */
export function ChoiceGroup({ label, value, choices, onChange, disabled }: ChoiceGroupProps) {
  const toKey = (v: number | null) => (v === null ? 'none' : String(v));
  return (
    <RadioGroup
      className={styles.group}
      orientation="horizontal"
      isDisabled={disabled}
      value={toKey(value)}
      onChange={(next) => onChange(choices.find((c) => toKey(c.value) === next)?.value ?? null)}
    >
      <Label className={styles.label}>{label}</Label>
      <div className={styles.choices}>
        {choices.map((c) => (
          <Radio key={toKey(c.value)} value={toKey(c.value)} className={styles.choice}>
            {c.text}
          </Radio>
        ))}
      </div>
    </RadioGroup>
  );
}
