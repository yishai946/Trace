import type { SearcherFieldProfile } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { NO_FITNESS_OR_SKILLS, NO_PROFILE, profileBrief } from './brief';

const profile = (patch: Partial<SearcherFieldProfile>): SearcherFieldProfile => ({
  fitness: null,
  experience: null,
  skills: [],
  equipment: [],
  organization: null,
  links: [],
  note: null,
  updatedAt: '2026-12-25T10:00:00.000Z',
  ...patch,
});

describe('profileBrief', () => {
  it('says there is no profile when nothing was filled in', () => {
    expect(profileBrief(null)).toBe(NO_PROFILE);
    expect(profileBrief(undefined)).toBe(NO_PROFILE);
    expect(profileBrief(profile({ updatedAt: null }))).toBe(NO_PROFILE);
  });

  it('says what is missing when only the equipment or the note were filled in', () => {
    expect(profileBrief(profile({ equipment: ['gps'], note: 'הערה' }))).toBe(NO_FITNESS_OR_SKILLS);
  });

  it('lists the fitness, the experience and the first skills', () => {
    expect(profileBrief(profile({ fitness: 'high', experience: 'rescue_unit', skills: ['navigation', 'drone'] }))).toBe(
      'כושר גבוה · חבר ביחידת חילוץ · ניווט, רחפן',
    );
  });

  it('leaves out "no experience" and counts the skills beyond the first two', () => {
    expect(profileBrief(profile({ experience: 'none', skills: ['navigation', 'drone', 'riding', 'tracker'] }))).toBe(
      'ניווט, רחפן, ועוד 2',
    );
    expect(profileBrief(profile({ fitness: 'low' }))).toBe('כושר נמוך');
  });
});
