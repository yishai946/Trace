import { and, eq } from 'drizzle-orm';
import type { Tx } from '../../db';
import { participations, searchers, sosAlerts } from '../../db/schema';
import { sosActive } from '../../errors';

/** Refuses while the searcher's SOS is active (409 SOS_ACTIVE, with who they are). */
export async function assertNoActiveSos(tx: Tx, participationId: string): Promise<void> {
  const open = await tx
    .select({ callsign: participations.callsign, name: searchers.name })
    .from(sosAlerts)
    .innerJoin(participations, eq(participations.id, sosAlerts.participationId))
    .innerJoin(searchers, eq(searchers.id, participations.searcherId))
    .where(and(eq(sosAlerts.participationId, participationId), eq(sosAlerts.status, 'active')));
  if (open.length > 0) throw sosActive(open);
}
