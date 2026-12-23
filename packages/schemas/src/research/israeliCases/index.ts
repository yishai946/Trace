import { z } from 'zod';

/** One published Israeli missing-person case for checking ISRID-based probability tables. `null` means unknown, never an estimate. */

const AgeGroup = z.enum(['child-0-6', 'child-7-12', 'teen-13-17', 'adult-18-64', 'senior-65-plus']);

const IsridCategory = z.enum([
  'child-1-3',
  'child-4-6',
  'child-7-9',
  'child-10-12',
  'child-13-15',
  'hiker',
  'dementia',
  'despondent',
  'mental-illness',
  'autism',
  'other',
]);

const Terrain = z.enum([
  'desert',
  'mountain',
  'forest',
  'agricultural',
  'coast-dunes',
  'urban',
  'river-stream',
  'mixed',
]);

const Outcome = z.enum(['found-alive', 'found-injured', 'found-deceased']);

/** Latitude or longitude rounded to 3 decimals (about 100 m) so a point never identifies a home. */
const roundedCoordinate = (min: number, max: number) =>
  z
    .number()
    .min(min)
    .max(max)
    .refine((value) => Math.abs(Math.round(value * 1000) - value * 1000) < 1e-6, 'at most 3 decimals');

const Point = z.strictObject({
  lat: roundedCoordinate(29.4, 33.4),
  lon: roundedCoordinate(34.2, 35.9),
  basis: z.enum(['reported', 'approximated-from-text']),
});

const Source = z.strictObject({
  url: z.url(),
  publisher: z.string().min(1),
  publishedOn: z.iso.date(),
});

export const IsraeliCase = z.strictObject({
  id: z.string().regex(/^IL-\d{3}$/),
  /** Date the person went missing; a month alone is allowed when the day was not published. */
  missingOn: z.union([z.iso.date(), z.string().regex(/^\d{4}-\d{2}$/)]),
  ageGroup: AgeGroup,
  ageYears: z.number().int().min(0).max(110).nullable(),
  isridCategory: IsridCategory,
  terrain: Terrain,
  lastKnownPoint: Point.nullable(),
  foundPoint: Point.nullable(),
  /** Straight-line distance as published, in km. Null when the source gives none. */
  reportedDistanceKm: z.number().positive().nullable(),
  hoursUntilFound: z.number().positive().nullable(),
  outcome: Outcome,
  sources: z.array(Source).min(1),
  notes: z.string().max(400).nullable(),
});

export type IsraeliCase = z.infer<typeof IsraeliCase>;

export const IsraeliCases = z.array(IsraeliCase).superRefine((cases, ctx) => {
  const seen = new Set<string>();
  cases.forEach((item, index) => {
    if (seen.has(item.id)) ctx.addIssue({ code: 'custom', path: [index, 'id'], message: 'duplicate id' });
    seen.add(item.id);
  });
});
