import { useCallback, useState } from 'react';

/** Something one view asks of another: it stays until the view that takes it clears it. */
export function useRequest<T>() {
  const [value, set] = useState<T | null>(null);
  const clear = useCallback(() => set(null), []);
  return { value, set, clear };
}
