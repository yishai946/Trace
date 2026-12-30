/*
 * Every number the smart assignment (UC-C32) weighs by. All of them are our own estimates, not from the book or the
 * spec; change them here only.
 */

/** Minutes one team takes over one area, the same target the smart split cuts areas to (decision 134). */
export const TARGET_AREA_MINUTES = 180;
/** An area is meant for a pair at least, and more people than this get in each other's way. */
export const MIN_TEAM = 2;
export const MAX_TEAM = 4;

/** An older position than this is said to be old. */
export const STALE_POSITION_MS = 10 * 60 * 1000;

/**
 * Added to every place, more than distance and a poor fit can take off: a needed place is worth filling, and between
 * two people the nearer and fitter still counts.
 */
export const FILL_VALUE = 100;

/** What filling one place in the most probable area is worth. */
export const PLACE_VALUE = 100;
/** How much the first, second, third and fourth person in an area add: the first most, so areas are manned first. */
export const PLACE_DECAY = [1, 0.8, 0.5, 0.35] as const;
/** The share of the value an area with no probability keeps, so it is still manned when people are left over. */
export const LOWEST_AREA_WEIGHT = 0.2;

/** Added for each point of the fit between the profile and the area (`searcherFit`). */
export const FIT_POINT_VALUE = 6;
/** Taken off for each kilometer in a straight line to the area, up to the cap. */
export const DISTANCE_PER_KM = 8;
export const DISTANCE_CAP = 40;
/** Taken off when the searcher's location is unknown, as for one two kilometers away. */
export const UNKNOWN_DISTANCE_COST = 16;
/** Added for staying in the area they are in, more in the middle of a search: a move has a price. */
export const STAY_BONUS = 15;
export const STAY_SEARCHING_BONUS = 35;
