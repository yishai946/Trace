import type { Mission } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { describePerson } from './describePerson';

const mission = (missingPerson: object) => ({ missingPerson }) as unknown as Mission;

describe('describePerson', () => {
  it('lists the name, the age and the description', () => {
    expect(describePerson(mission({ name: 'נועם', age: 74, description: 'מעיל חום' }))).toBe('נועם, 74, מעיל חום');
  });

  it('leaves out what the commander did not enter', () => {
    expect(describePerson(mission({ name: null, age: null, description: 'מעיל' }))).toBe('מעיל');
    expect(describePerson(mission({ name: null, age: null, description: null }))).toBeUndefined();
    expect(describePerson(undefined)).toBeUndefined();
  });

  it('cuts a long description', () => {
    expect(describePerson(mission({ name: null, age: null, description: 'א'.repeat(60) }))).toBe(`${'א'.repeat(40)}…`);
  });
});
