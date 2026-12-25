import type { SightingSource } from '../../sighting';

/** What a clue (a sighting that is not the LKP) does to the map once the commander includes it (decision 114, UC-C29). */
export interface ClueStrength {
  /** The part of the whole probability the clue takes for itself, 0 to 1. */
  mass: number;
  /** How far around the clue's position that mass is spread, meters (one standard deviation of a bell shape). */
  spreadMeters: number;
  /** Where the number comes from: ours until it is calibrated against real searches (decision 114). */
  origin: 'estimate';
  note: string;
}

/**
 * The strength of a clue by the kind of report. The commander never picks numbers. All of them are our own estimates
 * (decision 114) and are marked so on the screen: the reporter who saw the person themself is closer to the place and
 * the time than someone who tells what they saw.
 */
export const CLUE_STRENGTHS: Readonly<Record<SightingSource, ClueStrength>> = Object.freeze({
  self: {
    mass: 0.1,
    spreadMeters: 250,
    origin: 'estimate',
    note: 'Our estimate: the reporter saw the missing person themself, so the clue is sharp.',
  },
  witness: {
    mass: 0.05,
    spreadMeters: 500,
    origin: 'estimate',
    note: 'Our estimate: an eyewitness is less sure of the place and the time, so the clue is weaker and wider.',
  },
});

/** Clues together never take more than this part of the map, so a pile of them cannot erase the book's distances. */
export const MAX_CLUES_MASS = 0.5;

export function clueStrength(source: SightingSource): ClueStrength {
  return CLUE_STRENGTHS[source];
}
