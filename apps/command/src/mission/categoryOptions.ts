import { LPB_CATEGORIES, type LpbGroup } from '@trace/domain';

/** The picker lists the categories by group (the ages, then the conditions, activities, vehicles, work), each by name, and "other" last. */
const GROUP_ORDER: readonly LpbGroup[] = ['child', 'condition', 'recreation', 'vehicle', 'work', 'other'];

export const CATEGORY_OPTIONS = [...LPB_CATEGORIES]
  .sort(
    (a, b) =>
      Number(a.id === 'other') - Number(b.id === 'other') ||
      GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) ||
      (a.group === 'child' ? 0 : a.nameHe.localeCompare(b.nameHe, 'he')),
  )
  .map(({ id, nameHe }) => ({ id, label: nameHe }));
