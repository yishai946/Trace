/** The grounds of the terrain multipliers, by the names the book and the land cover give them. */
export const GROUND_NAMES: Record<string, string> = {
  structure: 'מבנים',
  road: 'דרכים',
  linear: 'מסלולים וגדרות',
  drainage: 'ערוצי נחל',
  water: 'מים',
  woods: 'יער',
  shrub: 'שיחים וסבך',
  field: 'שטח פתוח',
  rock: 'סלעים',
  ground: 'שטח אחר',
  blocked: 'שטח חסום',
  unknown: 'לא ידוע',
};

/** The limits of the recommendation, in a sentence or two (UC-C24). */
export const LIMITS =
  'נתוני ISRID מסוכמים בספר, ברובם אמריקאים, ולא נבדקו בשטח הישראלי. הכיסוי הוא אומדן, והנעדר מוגדר כסטטי אחרי הכיסוי.';
