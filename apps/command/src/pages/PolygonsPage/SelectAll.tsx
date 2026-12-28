import { Checkbox } from '../../components/Checkbox';
import type { Selection } from './useSelection';

/** Marks every listed area, or clears the marks. `label` shows the words next to the box. */
export function SelectAll({ selection, label }: { selection: Selection; label?: boolean }) {
  return (
    <Checkbox
      aria-label="סימון כל האזורים"
      isSelected={selection.all}
      isIndeterminate={!selection.all && selection.selected.length > 0}
      onChange={selection.toggleAll}
    >
      {label ? 'סימון הכל' : null}
    </Checkbox>
  );
}
