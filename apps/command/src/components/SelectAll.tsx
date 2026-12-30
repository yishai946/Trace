import type { Selection } from '../hooks/useSelection';
import { Checkbox } from './Checkbox';

/** Marks every listed row, or clears the marks. `label` names the box; `text` shows words next to it. */
export function SelectAll({ selection, label, text }: { selection: Selection; label: string; text?: string }) {
  return (
    <Checkbox
      aria-label={label}
      isSelected={selection.all}
      isIndeterminate={!selection.all && selection.selected.length > 0}
      onChange={selection.toggleAll}
    >
      {text ?? null}
    </Checkbox>
  );
}
