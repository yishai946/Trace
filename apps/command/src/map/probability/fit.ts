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
