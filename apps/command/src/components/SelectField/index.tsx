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
  /** The first item, which clears the choice. */
  noneLabel: string;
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
  description,
  isReadOnly = false,
  className,
}: SelectFieldProps) {
  const items = [{ id: NONE, label: noneLabel }, ...options];
  return (
    <Select
      className={[styles.field, className].filter(Boolean).join(' ')}
      selectedKey={value || NONE}
      onSelectionChange={(key) => onChange(key === NONE ? '' : String(key ?? ''))}
      isDisabled={isReadOnly}
    >
      <Label className={styles.label}>{label}</Label>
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
