/** The grounds of the terrain multipliers, by the names the land cover gives them. */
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

/** The one line of source the panel gives (UC-C24). */
export const SOURCE = 'מקור: Koester, Lost Person Behavior (ISRID)';
