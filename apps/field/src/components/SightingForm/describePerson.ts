import type { Mission } from '@trace/schemas';

/** The description is free text: past this it would push the form off the screen; "הנעדר" holds all of it. */
const DESCRIPTION_MAX = 40;

/** Who to look for, under the sighting's title: name, age and the start of the description. */
export function describePerson(mission: Mission | undefined): string | undefined {
  const person = mission?.missingPerson;
  if (!person) return undefined;
  const description = person.description?.replace(/\s+/g, ' ').trim();
  const short =
    description && description.length > DESCRIPTION_MAX
      ? `${description.slice(0, DESCRIPTION_MAX).trimEnd()}…`
      : description;
  return [person.name, person.age, short].filter(Boolean).join(', ') || undefined;
}
