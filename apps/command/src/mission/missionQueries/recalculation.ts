import { ProbabilityRecalculation } from '@trace/schemas';
import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api';
import { missionKeys } from './keys';

/** How long the answer to a calculation that changed nothing stays on the map. */
const SAID_FOR_MS = 5000;

/** A calculation reads the ground and may take long on a wide area; past this the button stops waiting for it. */
const TIMEOUT_MS = 120_000;

const SAID = {
  updated: 'חושב מחדש, המפה עודכנה.',
  unchanged: 'חושב מחדש, ללא שינוי.',
  failed: 'החישוב נכשל. אפשר לנסות שוב.',
} as const;

/** A calculation of the probability map asked for by hand: whether one runs, and what to say when it changed nothing. */
export function useRecalculation(missionId: string) {
  const queryClient = useQueryClient();
  const mutationKey = ['recalculate-probability', missionId];
  const [said, setSaid] = useState<string | null>(null);
  const { mutate } = useMutation({
    mutationKey,
    mutationFn: () =>
      apiRequest(`/missions/${missionId}/probability/recalculate`, {
        method: 'POST',
        schema: ProbabilityRecalculation,
        timeoutMs: TIMEOUT_MS,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: missionKeys.probability(missionId) }),
  });
  // Read from the mutation cache, so leaving the map and coming back still shows the calculation that runs.
  const running = useMutationState({ filters: { mutationKey, status: 'pending' } }).length > 0;
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), SAID_FOR_MS);
    return () => clearTimeout(timer);
  }, [said]);
  const run = useCallback(() => {
    if (running) return;
    setSaid(null);
    mutate(undefined, {
      onSuccess: ({ outcome }) => setSaid(SAID[outcome]),
      onError: () => setSaid(SAID.failed),
    });
  }, [running, mutate]);
  return { run, running, said };
}
