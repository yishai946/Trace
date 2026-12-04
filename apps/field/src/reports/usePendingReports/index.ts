import { CreateReportBody } from '@trace/schemas';
import { useEffect, useState } from 'react';
import { onOutboxChange, pendingOf, wasDropped } from '../../outbox';

interface PendingReports {
  /** Reports of the mission that wait on the phone. */
  count: number;
  /** Reports that waited on the phone and were then sent, while the notice of it shows (UC-F09). */
  sentCount: number;
  /** One of them says the missing person was located: the commander does not know yet (UC-F09). */
  located: boolean;
  /** The valid ones, in the order they wait, for the list of reports (UC-F11). */
  items: CreateReportBody[];
}

const NONE: PendingReports = { count: 0, sentCount: 0, located: false, items: [] };

/** How long "the report that waited was sent" shows. */
export const SENT_NOTICE_MS = 10_000;

/** A report that left the queue sooner than this was sent right away, which the form already said. */
export const WAITED_MS = 30_000;

/** The reports of the mission that wait in the outbox, kept up to date as they are added and sent. */
export function usePendingReports(missionId: string | null): PendingReports {
  const [pending, setPending] = useState<PendingReports>(NONE);
  useEffect(() => {
    if (!missionId) return;
    let active = true;
    // The reports seen waiting, with when they were saved; one that leaves the queue was sent or refused.
    let seen = new Map<string, number>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () =>
      void pendingOf('report', missionId)
        .then((items) => {
          if (!active) return;
          const reports = items.flatMap((item) => {
            const parsed = CreateReportBody.safeParse(item.payload);
            return parsed.success ? [parsed.data] : [];
          });
          const now = Date.now();
          const sent = [...seen].filter(
            ([id, savedAt]) => !items.some((item) => item.id === id) && !wasDropped(id) && now - savedAt >= WAITED_MS,
          ).length;
          seen = new Map(items.map((item) => [item.id, item.createdAt]));
          if (sent > 0) {
            clearTimeout(timer);
            timer = setTimeout(() => active && setPending((p) => ({ ...p, sentCount: 0 })), SENT_NOTICE_MS);
          }
          setPending((p) => ({
            count: items.length,
            sentCount: p.sentCount + sent,
            located: reports.some((report) => report.type === 'located'),
            items: reports,
          }));
        })
        .catch(() => undefined);
    load();
    const off = onOutboxChange(load);
    return () => {
      active = false;
      clearTimeout(timer);
      off();
    };
  }, [missionId]);
  return missionId ? pending : NONE;
}
