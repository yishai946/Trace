import { useState } from 'react';
import { useSearchFinish } from '../../../mission/useSearchFinish';

/**
 * "סיימת לחפש?" and its answer (UC-F08). Only a search that goes on can be finished: once it stopped, also by the
 * commander, the question closes and does not wait for the next search.
 */
export function useFinishQuestion(inSearch: boolean) {
  const { finish, pending, error } = useSearchFinish();
  const [asking, setAsking] = useState(false);
  if (asking && !inSearch) setAsking(false);
  return {
    asking: asking && inSearch,
    ask: () => setAsking(true),
    question: { onFinish: finish, onCancel: () => setAsking(false), pending, error },
  };
}
