import type { Selection } from '../hooks/useSelection';
import { Checkbox } from './Checkbox';

/** Marks one row of a list for a group action. `name` says which, for a screen reader. */
export function SelectBox({ id, name, selection }: { id: string; name: string; selection: Selection }) {
  return (
    <Checkbox aria-label={`בחירת ${name}`} isSelected={selection.has(id)} onChange={(on) => selection.toggle(id, on)}>
      {null}
    </Checkbox>
  );
}
