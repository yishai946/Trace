import { CreateCommanderBody, MIN_PASSWORD_LENGTH } from '@trace/schemas';

/** Long enough to pass the length check, yet nothing but spaces. */
export const isBlankPassword = (password: string) => password.length >= MIN_PASSWORD_LENGTH && !password.trim();

/** Whether the server will take the password: its own rule, so the two cannot drift apart. */
export const isAcceptedPassword = (password: string) => CreateCommanderBody.shape.password.safeParse(password).success;
