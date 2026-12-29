import { useState } from 'react';

/** Notices the searcher did not close yet. One that ended is forgotten, so it shows again when it comes back. */
export function useOpenNotices<Kind extends string>(active: Kind[]) {
  const [closed, setClosed] = useState<Kind[]>([]);
  const still = closed.filter((kind) => active.includes(kind));
  // Adjusted while rendering, so a notice that returns in the next render is not taken for a closed one.
  if (still.length !== closed.length) setClosed(still);
  return {
    open: active.filter((kind) => !still.includes(kind)),
    close: (kind: Kind) => setClosed([...still, kind]),
  };
}
