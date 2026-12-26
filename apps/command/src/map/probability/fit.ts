import type { ProbabilityBasis } from '@trace/schemas';

type Distance = ProbabilityBasis['distance'];

export const ISRAEL_FIT_NAMES = { strong: 'חזקה', medium: 'בינונית', weak: 'חלשה' } as const;

const CLIMATES: Record<string, string> = { temperate: 'אקלים ממוזג', dry: 'אקלים יבש', urban: 'עירוני' };
const TERRAINS: Record<string, string> = { mountain: 'הררי', flat: 'מישורי', 'non-mountain': 'מישורי' };

/** A book column as words: "אקלים יבש, הררי". */
export function groundName(ground: { climate: string | null; terrain: string | null } | null): string {
  if (!ground?.climate) return 'לא ידוע';
  const parts = [
    CLIMATES[ground.climate] ?? ground.climate,
    ground.terrain && (TERRAINS[ground.terrain] ?? ground.terrain),
  ];
  return parts.filter(Boolean).join(', ');
}

/** "התאמה לישראל: חזקה", or nothing for a map made before the rating was kept. */
export function israelFitText(distance: Distance | undefined): string | null {
  return distance?.israelFit ? `התאמה לישראל: ${ISRAEL_FIT_NAMES[distance.israelFit]} (הערכה שלנו)` : null;
}
