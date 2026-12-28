import { MIN_PASSWORD_LENGTH } from '@trace/schemas';

/** Long enough to pass the length check, yet nothing but spaces. */
export const isBlankPassword = (password: string) => password.length >= MIN_PASSWORD_LENGTH && !password.trim();

/** Whether the server will take the password. */
export const isAcceptedPassword = (password: string) =>
  password.length >= MIN_PASSWORD_LENGTH && !isBlankPassword(password);
