import { SaveSearcherFieldProfileBody } from '@trace/schemas';
import { z } from 'zod';
import { ApiRequestError } from '../../api';
import type { OutboxSender } from '../../outbox';
import { useSession } from '../../state/session';
import { deleteFieldProfile, putFieldProfile } from '../requests';

/**
 * The outbox stream of the profile. The profile belongs to the searcher, not to a mission (UC-F18), so its items share
 * one stream of their own.
 */
export const PROFILE_STREAM = 'searcher-profile';

/** A change of the profile as the outbox keeps it: the whole profile to save, or its deletion. */
export const QueuedProfileChange = z.discriminatedUnion('action', [
  z.object({ action: z.literal('save'), profile: SaveSearcherFieldProfileBody }),
  z.object({ action: z.literal('delete') }),
]);
export type QueuedProfileChange = z.input<typeof QueuedProfileChange>;

/**
 * Sends the newest change of the profile (UC-F18, UC-S03). Each change holds the whole profile, so the older ones in
 * the batch are replaced by it and go with it. A refusal that will not change (400, 403, 404) drops them; no network,
 * 5xx and 401 keep them for the next try.
 */
export const profileSender: OutboxSender = {
  batchSize: 50,
  async send(_stream, items) {
    const newest = QueuedProfileChange.safeParse(items.at(-1)?.payload);
    if (!newest.success) return 'drop-batch';
    const { token } = useSession.getState();
    if (!token) throw new Error('Not signed in');
    try {
      if (newest.data.action === 'save') await putFieldProfile(token, newest.data.profile);
      else await deleteFieldProfile(token);
    } catch (error) {
      if (error instanceof ApiRequestError && [400, 403, 404].includes(error.status)) return 'drop-batch';
      throw error;
    }
    return 'sent';
  },
};
