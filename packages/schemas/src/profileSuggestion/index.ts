import { MAX_SUGGESTION_TEXT_LENGTH, MOBILITY_LEVELS, TERRAIN_TYPES, hasLpbCategory } from '@trace/domain';
import { z } from 'zod';

/**
 * UC-C22: the text to read. Without it the saved description and additional information are used. The request saves
 * nothing and carries neither the missing person's name nor a photo.
 */
export const ProfileSuggestionBody = z.object({
  text: z.string().max(MAX_SUGGESTION_TEXT_LENGTH).nullable().default(null),
});

const option = <T extends z.ZodType>(value: T) => z.object({ value, probability: z.number().min(0).max(1) });
const options = <T extends z.ZodType>(value: T) => z.array(option(value)).max(3);

/**
 * A suggested profile: for each field the most likely values, best first, at most three. `enoughInformation` is false
 * when the text had too little to go on, and then every list is empty.
 */
export const ProfileSuggestion = z
  .object({
    enoughInformation: z.boolean(),
    lpbCategory: options(z.string().refine(hasLpbCategory)),
    terrainType: options(z.enum(TERRAIN_TYPES)),
    mobility: options(z.enum(MOBILITY_LEVELS)),
  })
  .meta({ id: 'ProfileSuggestion' });

export type ProfileSuggestion = z.infer<typeof ProfileSuggestion>;
export type ProfileSuggestionBody = z.input<typeof ProfileSuggestionBody>;
