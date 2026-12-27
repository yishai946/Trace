/**
 * The three kinds of user (spec §3). An admin (מנהל כוח) and a commander sign in to Command with email and password; a
 * searcher signs in to Field with a phone number and OTP. An admin is a separate account made only by a server command
 * (decision 118): it creates missions and gives each a commander, who then runs it.
 */
export const USER_ROLES = ['admin', 'commander', 'searcher'] as const;
export type UserRole = (typeof USER_ROLES)[number];
