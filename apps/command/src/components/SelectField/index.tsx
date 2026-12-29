import {
  Button as AriaButton,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select,
  SelectValue,
  Text,
} from 'react-aria-components';
import styles from './SelectField.module.css';

/** The id the "nothing chosen" item carries; the field's value for it is the empty string. */
const NONE = '__none';

export interface SelectOption {
  id: string;
  label: string;
}

export interface SelectFieldProps {
  label: string;
  /** The chosen option's id, or empty for none. */
  value: string;
  onChange: (value: string) => void;
  options: readonly SelectOption[];
  /** The first item, which clears the choice; without it something is always chosen. */
  noneLabel?: string;
  /** The label only names the field, for a toolbar where the chosen option says enough. */
  hideLabel?: boolean;
  description?: string;
  /** A field that cannot be changed (a mission that ended): dimmed, and not opened. */
  isReadOnly?: boolean;
  className?: string;
}

/** A labelled single choice from a short list, with an item that clears it. */
export function SelectField({
  label,
  value,
  onChange,
  options,
  noneLabel,
  hideLabel = false,
  description,
  isReadOnly = false,
  className,
}: SelectFieldProps) {
  const items = noneLabel === undefined ? [...options] : [{ id: NONE, label: noneLabel }, ...options];
  return (
    <Select
      className={[styles.field, className].filter(Boolean).join(' ')}
      selectedKey={value || NONE}
      onSelectionChange={(key) => onChange(key === NONE ? '' : String(key ?? ''))}
      isDisabled={isReadOnly}
      aria-label={hideLabel ? label : undefined}
    >
      {!hideLabel && <Label className={styles.label}>{label}</Label>}
      <AriaButton className={styles.select}>
        <SelectValue className={value ? undefined : styles.placeholder} />
        <span aria-hidden="true">▾</span>
      </AriaButton>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
      <Popover className={styles.popover}>
        <ListBox className={styles.list} items={items}>
          {(item) => (
            <ListBoxItem id={item.id} textValue={item.label} className={styles.item}>
              {item.label}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </Select>
  );
}
