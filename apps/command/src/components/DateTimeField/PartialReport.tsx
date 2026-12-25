import { useContext, useEffect } from 'react';
import { DateFieldStateContext, TimeFieldStateContext } from 'react-aria-components';

/**
 * Tells the field whether what a DateInput shows is only partly filled. React Aria reports no change for that and keeps
 * the last complete value, so without this an erased segment would be saved as it was.
 */
export function PartialReport({ onPartial }: { onPartial: (partial: boolean) => void }) {
  const dateState = useContext(DateFieldStateContext);
  const timeState = useContext(TimeFieldStateContext);
  const segments = (dateState ?? timeState)?.segments.filter((segment) => segment.isEditable) ?? [];
  const empty = segments.filter((segment) => segment.isPlaceholder).length;
  // A year still being typed or erased is a valid number to React Aria: 202 is the year 202.
  const shortYear = segments.some((s) => s.type === 'year' && !s.isPlaceholder && Number(s.value) < 1000);
  const partial = shortYear || (empty > 0 && empty < segments.length);
  useEffect(() => onPartial(partial), [partial, onPartial]);
  return null;
}
