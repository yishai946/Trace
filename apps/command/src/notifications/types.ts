import { z } from 'zod';

/** Where a notification leads: a view of the mission, and for a report the report to open. */
export const NotificationTarget = z.discriminatedUnion('view', [
  z.object({ view: z.literal('sos'), id: z.string().optional() }),
  z.object({ view: z.literal('map') }),
  z.object({ view: z.literal('sighting'), id: z.string() }),
  z.object({ view: z.literal('searchers') }),
  z.object({ view: z.literal('reports'), id: z.string() }),
]);

/** A critical one is an action the commander must see (SOS, a located report); an info one is a heads-up. */
export const NotificationSeverity = z.enum(['critical', 'info']);

export const AppNotification = z.object({
  /** Stable per event, so the same event arriving twice is one notification. */
  id: z.string(),
  missionId: z.string(),
  kind: z.enum(['sos', 'located', 'sighting', 'joined', 'warning']),
  severity: NotificationSeverity,
  title: z.string(),
  detail: z.string(),
  occurredAt: z.string(),
  target: NotificationTarget,
});

export type NotificationTarget = z.infer<typeof NotificationTarget>;
export type NotificationSeverity = z.infer<typeof NotificationSeverity>;
export type AppNotification = z.infer<typeof AppNotification>;
