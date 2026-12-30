import { useId, useState } from 'react';
import { Button } from 'react-aria-components';
import { PencilIcon } from '../../components/icons';
import { Tip } from '../../components/Tip';
import { NameField } from './NameField';
import styles from './PolygonInspector.module.css';

interface PolygonNameProps {
  /** The polygon's saved name. */
  name: string;
  canEdit: boolean;
  busy: boolean;
  /** The last request failed: the saved name is shown again. */
  failed: boolean;
  onRename: (name: string) => void;
}

/** The polygon's name. Pressing it edits it in place; the pencil beside it says that it can be changed. */
export function PolygonName({ name, canEdit, busy, failed, onRename }: PolygonNameProps) {
  const [editing, setEditing] = useState(false);
  /** The keyboard closed the field: focus goes back to the name. */
  const [refocus, setRefocus] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  const [seen, setSeen] = useState(name);
  const hintId = useId();

  // A name that arrived ends the wait for the typed one; another commander's name is not this one's "saved".
  if (name !== seen) {
    setSeen(name);
    if (name !== sent) setSent(null);
  }

  if (!canEdit) return <>{name}</>;
  if (editing) {
    return (
      <NameField
        name={name}
        onRename={(typed) => {
          setSent(typed);
          onRename(typed);
        }}
        onDone={(byKeyboard) => {
          setRefocus(byKeyboard);
          setEditing(false);
        }}
      />
    );
  }
  return (
    <>
      <Tip label="שנה את השם">
        <Button
          className={styles.name}
          aria-describedby={hintId}
          autoFocus={refocus}
          // Not disabled while busy: a disabled button drops the keyboard focus that came back to it.
          aria-disabled={busy || undefined}
          onPress={() => !busy && setEditing(true)}
        >
          {/* The typed name stands until the saved one arrives. */}
          {sent !== null && !failed && busy ? sent : name}
          <PencilIcon />
        </Button>
      </Tip>
      {/* Describes the button without becoming part of the heading. */}
      <span id={hintId} hidden>
        שנה את השם
      </span>
      {sent === name && (
        <span role="status" className={styles.saved}>
          נשמר
        </span>
      )}
    </>
  );
}
