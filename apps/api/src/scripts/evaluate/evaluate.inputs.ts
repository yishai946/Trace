import type { IsraeliCase } from '@trace/schemas';

/**
 * How a case's published description maps to the inputs the engine takes. Fixed before any result was looked at and
 * not tuned afterwards. 'other' has no category of its own in the case data, so the engine cannot run for it.
 */
const CATEGORY: Record<IsraeliCase['isridCategory'], string | null> = {
  'child-1-3': 'child-1-3',
  'child-4-6': 'child-4-6',
  'child-7-9': 'child-7-9',
  'child-10-12': 'child-10-12',
  'child-13-15': 'youth-13-15',
  hiker: 'hiker',
  dementia: 'dementia',
  despondent: 'despondent',
  'mental-illness': 'mental-illness',
  autism: 'autistic',
  other: null,
};

/** The commander's terrain type (climate and relief) for the case's terrain: desert is dry, the rest temperate. */
const TERRAIN_TYPE: Record<IsraeliCase['terrain'], string> = {
  desert: 'dry-mountain',
  mountain: 'temperate-mountain',
  forest: 'temperate-mountain',
  agricultural: 'temperate-flat',
  'coast-dunes': 'temperate-flat',
  urban: 'urban',
  'river-stream': 'temperate-flat',
  mixed: 'temperate-flat',
};

export interface EngineInputs {
  categoryId: string;
  terrainType: string;
}

/** The engine's inputs for a case, or why it cannot run on it. */
export function engineInputsOf(item: IsraeliCase): { inputs: EngineInputs } | { skipped: string } {
  if (!item.lastKnownPoint) return { skipped: 'no last known point' };
  if (!item.foundPoint) return { skipped: 'no found point' };
  const categoryId = CATEGORY[item.isridCategory];
  if (!categoryId) return { skipped: 'category "other" has no table in the book' };
  return { inputs: { categoryId, terrainType: TERRAIN_TYPE[item.terrain] } };
}
