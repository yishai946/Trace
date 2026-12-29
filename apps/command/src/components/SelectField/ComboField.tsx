import { useState } from 'react';
import {
  Button as AriaButton,
  ComboBox,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Text,
} from 'react-aria-components';
import styles from './SelectField.module.css';
import type { SelectFieldProps } from '.';

const NONE = '__none';

/** A labelled choice from a long list that is searched by typing (the missing person's category). */
export function ComboField({
  label,
  value,
  onChange,
  options,
  noneLabel = '',
  description,
  isReadOnly = false,
  className,
}: SelectFieldProps) {
  const items = [{ id: NONE, label: noneLabel }, ...options];
  const [typed, setTyped] = useState<string | null>(null);
  const chosen = options.find((option) => option.id === value);
  return (
    <ComboBox
      className={[styles.field, className].filter(Boolean).join(' ')}
      defaultItems={items}
      selectedKey={value || NONE}
      inputValue={typed ?? chosen?.label ?? noneLabel}
      onInputChange={setTyped}
      onSelectionChange={(key) => {
        if (key === null) return;
        onChange(key === NONE ? '' : String(key));
        setTyped(null);
      }}
      onOpenChange={(open) => {
        if (!open) setTyped(null);
      }}
      menuTrigger="focus"
      allowsEmptyCollection
      isDisabled={isReadOnly}
    >
      <Label className={styles.label}>{label}</Label>
      <div className={styles.combo}>
        <Input className={styles.input} onFocus={(event) => event.currentTarget.select()} />
        <AriaButton className={styles.chevron}>▾</AriaButton>
      </div>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
      <Popover className={styles.popover}>
        <ListBox className={styles.list} renderEmptyState={() => <p className={styles.item}>לא נמצאה קטגוריה</p>}>
          {(item: { id: string; label: string }) => (
            <ListBoxItem id={item.id} textValue={item.label} className={styles.item}>
              {item.label}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}
