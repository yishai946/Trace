import { USER_ROLES } from '@trace/domain';
import { z } from 'zod';

/** The signed-in user, as /api/auth/get-session returns it. Better Auth sends more fields; only these are read. */
export const SessionUser = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(USER_ROLES),
  /** E.164. Absent or null until the user has one (a commander sets it for Field's "call the commander"). */
  phoneNumber: z.string().nullish(),
});

/** /api/auth/get-session: the current session, or null when nobody is signed in. */
export const AuthSession = z.object({ user: SessionUser }).nullable();

/** The shortest password an email account may have (decision 123). The API enforces it; Command checks it first. */
export const MIN_PASSWORD_LENGTH = 12;
/** Better Auth's limit: a longer password can be stored but never signs in. */
export const MAX_PASSWORD_LENGTH = 128;

/** Long enough to pass the length check, yet nothing but spaces. */
export const isBlankPassword = (password: string) => password.length >= MIN_PASSWORD_LENGTH && !password.trim();

/** A password being set, wherever it is set. Signing in does not use it, so an existing password keeps working. */
export const NewPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, 'Use a password of at least 12 characters')
  .max(MAX_PASSWORD_LENGTH)
  .refine((password) => !isBlankPassword(password), 'A password cannot be only spaces');

export const SignInBody = z.object({ email: z.email(), password: z.string().min(1) });

export type SessionUser = z.infer<typeof SessionUser>;
export type AuthSession = z.infer<typeof AuthSession>;
export type SignInBody = z.infer<typeof SignInBody>;

/** Digits in a phone sign-in code (UC-F01). Wireframe Fm01 and Better Auth's default; the API passes it to the plugin. */
export const OTP_LENGTH = 6;

/** POST /api/auth/phone-number/verify: the session token Field sends as `Authorization: Bearer`. Better Auth sends more fields. */
export const PhoneSignIn = z.object({ token: z.string().min(1), user: z.object({ id: z.string() }) });
export type PhoneSignIn = z.infer<typeof PhoneSignIn>;
