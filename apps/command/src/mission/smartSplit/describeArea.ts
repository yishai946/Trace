const DIRECTIONS = ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'] as const;

/** The compass point of a bearing in degrees (0 is north), in words. */
export function compassName(degrees: number): string {
  return DIRECTIONS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8] ?? DIRECTIONS[0];
}

/** Meters under a kilometer, otherwise kilometers with one decimal. */
export function distanceName(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} מ׳` : `${(meters / 1000).toFixed(1)} ק״מ`;
}

/** Minutes as hours and minutes: `45 דק׳`, `2 ש׳`, `2 ש׳ 30 דק׳`. */
export function durationName(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours === 0) return `${rest} דק׳`;
  return rest === 0 ? `${hours} ש׳` : `${hours} ש׳ ${rest} דק׳`;
}
