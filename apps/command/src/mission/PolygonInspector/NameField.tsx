import { useState } from 'react';
import { Input, Label, TextField } from 'react-aria-components';
import styles from './PolygonInspector.module.css';

interface NameFieldProps {
  /** The polygon's saved name. */
  name: string;
  disabled: boolean;
  onRename: (name: string) => void;
  autoFocus?: boolean;
  /** Escape: the typed name is dropped and the field closes. */
  onDismiss?: () => void;
}

/** The polygon's name field: saves on Enter or leaving the field, and confirms once the saved name arrives. */
export function NameField({ name: savedValue, disabled, onRename, autoFocus, onDismiss }: NameFieldProps) {
  const [name, setName] = useState(savedValue);
  const [shownName, setShownName] = useState(savedValue);
  const [savedName, setSavedName] = useState<string | null>(null);

  // A name that changed elsewhere (another commander, or the saved answer) replaces what is typed.
  if (savedValue !== shownName) {
    setShownName(savedValue);
    setName(savedValue);
  }

  // A polygon always has a name: a blank field goes back to the current one.
  const saveName = () => {
    const trimmed = name.trim();
    if (!trimmed) setName(savedValue);
    else if (trimmed !== savedValue) {
      setSavedName(trimmed);
      onRename(trimmed);
    }
  };

  return (
    <>
      <TextField
        className={styles.field}
        value={name}
        onChange={setName}
        onBlur={saveName}
        onKeyDown={(e) => {
          if (e.key === 'Enter') saveName();
          if (e.key !== 'Escape' || !onDismiss) return;
          e.preventDefault();
          e.stopPropagation();
          setName(savedValue);
          onDismiss();
        }}
        isDisabled={disabled}
        maxLength={60}
        autoFocus={autoFocus}
      >
        <Label className={styles.label}>שם הפוליגון</Label>
        <Input className={styles.input} placeholder="ללא שם" />
      </TextField>
      {savedName === savedValue && name === savedValue && (
        <p role="status" className={styles.hint}>
          נשמר
        </p>
      )}
    </>
  );
}
