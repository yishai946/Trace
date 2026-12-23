import {
  FITNESS_LEVELS,
  isProfileLink,
  SAR_EXPERIENCE_LEVELS,
  SEARCHER_EQUIPMENT,
  SEARCHER_ORGANIZATION_MAX,
  SEARCHER_PROFILE_LINKS_MAX,
  SEARCHER_PROFILE_NOTE_MAX,
  SEARCHER_SKILLS,
} from '@trace/domain';
import { z } from 'zod';
import { IsoDateTime } from './datetime';

/** Longest searcher name, in characters. */
export const SEARCHER_NAME_MAX = 60;

/** The name a searcher enters on first sign-in (UC-F01, decision 48). */
export const SearcherName = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(SEARCHER_NAME_MAX)
  .refine((name) => !name.includes('\u0000'), 'Name has an invalid character');

/** The signed-in searcher's own profile. */
export const SearcherProfile = z
  .object({ id: z.uuid(), phone: z.string(), name: z.string() })
  .meta({ id: 'SearcherProfile' });

/** PUT /api/searchers/me: the searcher's name. */
export const SaveSearcherProfileBody = z.object({ name: SearcherName }).meta({ id: 'SaveSearcherProfileBody' });

export type SearcherProfile = z.infer<typeof SearcherProfile>;
export type SaveSearcherProfileBody = z.infer<typeof SaveSearcherProfileBody>;

/** Free text of the profile: trimmed, and an empty answer counts as none. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((text) => !text.includes('\u0000'), 'Text has an invalid character')
    .nullable()
    .transform((text) => (text ? text : null));

/** A list of choices, each at most once. */
const choices = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .array(z.enum(values))
    .max(values.length)
    .refine((list) => new Set(list).size === list.length, 'A choice appears twice');

/**
 * PUT /api/searchers/me/profile: everything the searcher tells about themselves (UC-F18). Every field is optional, and
 * the whole profile is sent each time, so a field left out is cleared.
 */
export const SaveSearcherFieldProfileBody = z
  .object({
    fitness: z.enum(FITNESS_LEVELS).nullable().default(null),
    experience: z.enum(SAR_EXPERIENCE_LEVELS).nullable().default(null),
    skills: choices(SEARCHER_SKILLS).default([]),
    equipment: choices(SEARCHER_EQUIPMENT).default([]),
    organization: optionalText(SEARCHER_ORGANIZATION_MAX).default(null),
    /** Shown to the commander as links and never fetched by the server: `https` only. */
    links: z
      .array(z.string().trim().refine(isProfileLink, 'Only https links are allowed'))
      .max(SEARCHER_PROFILE_LINKS_MAX)
      .refine((links) => new Set(links).size === links.length, 'A link appears twice')
      .default([]),
    note: optionalText(SEARCHER_PROFILE_NOTE_MAX).default(null),
  })
  .meta({ id: 'SaveSearcherFieldProfileBody' });

/**
 * The searcher's profile for assignment (UC-F18), kept between missions. `updatedAt` is null while the searcher has not
 * filled in anything. The commander of a mission the searcher is in sees it; other searchers never do.
 */
export const SearcherFieldProfile = z
  .object({
    fitness: z.enum(FITNESS_LEVELS).nullable(),
    experience: z.enum(SAR_EXPERIENCE_LEVELS).nullable(),
    skills: z.array(z.enum(SEARCHER_SKILLS)),
    equipment: z.array(z.enum(SEARCHER_EQUIPMENT)),
    organization: z.string().nullable(),
    links: z.array(z.string()),
    note: z.string().nullable(),
    updatedAt: IsoDateTime.nullable(),
  })
  .meta({ id: 'SearcherFieldProfile' });

export type SaveSearcherFieldProfileBody = z.input<typeof SaveSearcherFieldProfileBody>;
export type SearcherFieldProfile = z.infer<typeof SearcherFieldProfile>;
