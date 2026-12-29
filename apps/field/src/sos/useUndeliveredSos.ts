import { create } from 'zustand';
import type { SosSendFailure } from './sendFailure';

/**
 * Why the searcher's last SOS was not delivered, or null. The SOS screen sets it, so the other screens can say it too
 * (#1209): a searcher who left the SOS screen must not think that help is on its way.
 */
export const useUndeliveredSos = create<{ failure: SosSendFailure | null }>(() => ({ failure: null }));
