import { useState } from 'react';
import { Input, TextField } from 'react-aria-components';
import styles from './PolygonInspector.module.css';

interface NameFieldProps {
  /** The polygon's saved name. */
  name: string;
  onRename: (name: string) => void;
  /** The field is finished with; `byKeyboard` after Enter or Escape, not after leaving it. */
  onDone: (byKeyboard: boolean) => void;
}

/** The polygon's name field: saves on Enter or leaving the field, and drops what was typed on Escape. */
export function NameField({ name: savedValue, onRename, onDone }: NameFieldProps) {
  const [name, setName] = useState(savedValue);
  const [shownName, setShownName] = useState(savedValue);

  // A name that changed elsewhere (another commander) replaces what is typed.
  if (savedValue !== shownName) {
    setShownName(savedValue);
    setName(savedValue);
  }

  // A polygon always has a name: a blank field keeps the current one.
  const finish = (byKeyboard: boolean) => {
    const trimmed = name.trim();
    if (trimmed && trimmed !== savedValue) onRename(trimmed);
    onDone(byKeyboard);
  };

  return (
    <TextField
      className={styles.field}
      aria-label="שם הפוליגון"
      value={name}
      onChange={setName}
      onBlur={() => finish(false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          // Without this, the same press reaches the name button that takes the focus back, and opens the field again.
          e.preventDefault();
          finish(true);
        }
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        onDone(true);
      }}
      maxLength={60}
      autoFocus
    >
      <Input className={styles.input} onFocus={(e) => e.target.select()} />
    </TextField>
  );
}
