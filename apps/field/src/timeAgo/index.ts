const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** How long ago, in one unit: "לפני 8 שנ׳", "לפני דקה", "לפני 3 שע׳", "לפני יום" or "לפני 4 ימים". */
export function timeAgo(at: number, now: number): string {
  const passed = Math.max(0, now - at);
  if (passed < SECOND_MS) return 'עכשיו';
  if (passed < MINUTE_MS) return `לפני ${Math.floor(passed / SECOND_MS)} שנ׳`;
  if (passed < 2 * MINUTE_MS) return 'לפני דקה';
  if (passed < HOUR_MS) return `לפני ${Math.floor(passed / MINUTE_MS)} דק׳`;
  if (passed < 2 * HOUR_MS) return 'לפני שעה';
  if (passed < DAY_MS) return `לפני ${Math.floor(passed / HOUR_MS)} שע׳`;
  if (passed < 2 * DAY_MS) return 'לפני יום';
  return `לפני ${Math.floor(passed / DAY_MS)} ימים`;
}
