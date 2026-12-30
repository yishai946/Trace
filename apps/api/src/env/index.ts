import { OTP_LENGTH } from '@trace/schemas';
import { z } from 'zod';
import { defaultLogLevel, LOG_LEVELS } from '../logging';

/** The database from docker-compose.yml. Every other environment sets DATABASE_URL. */
export const LOCAL_DATABASE_URL = 'postgres://trace:trace@localhost:5433/trace';

/** Signs session cookies outside production only. Production must set its own AUTH_SECRET. */
const DEV_AUTH_SECRET = 'trace-development-secret-not-for-production-use';

/** A variable left blank in a `.env` file counts as unset. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const EnvInput = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3001),
  WEB_ORIGIN: z.url().default('http://localhost:5173'),
  /** Defaults by NODE_ENV: `info` in production and development, `silent` in tests. */
  LOG_LEVEL: z.enum(LOG_LEVELS).optional(),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }).default(LOCAL_DATABASE_URL),
  /** The address clients reach the API at; Better Auth builds its callback URLs from it. */
  API_URL: z.url().default('http://localhost:3001'),
  AUTH_SECRET: z.string().min(32).default(DEV_AUTH_SECRET),
  /** Expo's access token for enhanced push security. Optional: push is sent without it when unset. */
  EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
  /**
   * Set to `true` behind a reverse proxy (Caddy, deploy/) so the client address is read from `X-Forwarded-For`. Off by default:
   * without a proxy the header comes from the client and anyone could forge it.
   */
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  /**
   * Meters of GPS margin near a polygon border before a searcher counts as outside it (UC-S04, decision 14). TBD in
   * the spec, so there is no default: unset means the exact boundary.
   */
  OUT_OF_POLYGON_TOLERANCE_METERS: optional(z.coerce.number().min(0)),
  /**
   * Seconds without GPS before the loss is escalated to the commander (UC-S04, decision 42). TBD in the spec, so there
   * is no default: unset means no escalation.
   */
  GPS_LOST_ESCALATION_SECONDS: optional(z.coerce.number().int().positive()),
  /**
   * Seconds without an update (GPS point or battery report) before the commander is alerted that contact with a
   * searcher is lost (UC-S04, decision 44). TBD in the spec, so there is no default: unset means no alert.
   */
  LOST_CONTACT_AFTER_SECONDS: optional(z.coerce.number().int().positive()),
  /**
   * Test environments only: phone numbers (E.164, comma separated) that sign in with TEST_OTP_CODE and are never sent
   * an SMS. Both or none.
   */
  TEST_PHONES: optional(z.string().regex(/^\+[1-9]\d{7,14}(,\+[1-9]\d{7,14})*$/, 'E.164 numbers separated by commas')),
  TEST_OTP_CODE: optional(z.string().regex(new RegExp(String.raw`^\d{${OTP_LENGTH}}$`), `${OTP_LENGTH} digits`)),
  /** Server side only. Without it the profile suggestion (UC-C22) is off and the commander fills the profile by hand. */
  GEMINI_API_KEY: optional(z.string().min(1)),
  /** The Decisions API model that decides the missing person's category from the questionnaire (UC-C22). */
  GEMINI_DECISION_MODEL: z.string().min(1).default('gemini-decision-2'),
  /** The model that words the name and reason of each area of the smart split (decision 134). */
  GEMINI_TEXT_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  /** Local runs only: decide the category from the answers alone, with no service. Ignored in production. */
  PROFILE_QUESTIONNAIRE_STAND_IN: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  /** `false` on a database server with room to spare: migrations then leave its settings alone. */
  LIMIT_DATABASE_SERVER: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  /** How large the database may grow before terrain stops loading. Defaults in production to what its disk holds. */
  TERRAIN_MAX_DATABASE_MB: optional(z.coerce.number().int().positive()),
  /** Error tracking is off without a DSN. */
  SENTRY_DSN: optional(z.url()),
  /** Defaults to NODE_ENV. */
  SENTRY_ENVIRONMENT: optional(z.string().min(1)),
  /** Defaults to `trace-api@<package version>`. */
  SENTRY_RELEASE: optional(z.string().min(1)),
  /** Share of requests traced, 0 to 1. Defaults to 0.05 in production and 0 elsewhere. */
  SENTRY_TRACES_SAMPLE_RATE: optional(z.coerce.number().min(0).max(1)),
  /** Grafana Cloud Loki: the push host, the user (instance id) and a token that may only write logs. All or none. */
  LOKI_URL: optional(z.url()),
  LOKI_USER: optional(z.string().min(1)),
  LOKI_TOKEN: optional(z.string().min(1)),
  /**
   * The S3-compatible bucket that holds photos. All four or none; none keeps
   * photos in memory, which is lost on restart, so production requires them.
   */
  BUCKET_ENDPOINT: optional(z.url()),
  BUCKET_NAME: optional(z.string().min(1)),
  BUCKET_ACCESS_KEY_ID: optional(z.string().min(1)),
  BUCKET_SECRET_ACCESS_KEY: optional(z.string().min(1)),
  /** `auto` suits Cloudflare R2; other stores name their region. */
  BUCKET_REGION: z.string().min(1).default('auto'),
});

const LOKI_VARIABLES = ['LOKI_URL', 'LOKI_USER', 'LOKI_TOKEN'] as const;
const BUCKET_VARIABLES = [
  'BUCKET_ENDPOINT',
  'BUCKET_NAME',
  'BUCKET_ACCESS_KEY_ID',
  'BUCKET_SECRET_ACCESS_KEY',
] as const;

/** Reports a group of variables that are only partly set. */
function requireAllOrNone(
  env: z.infer<typeof EnvInput>,
  names: readonly (keyof z.infer<typeof EnvInput>)[],
  ctx: z.RefinementCtx,
) {
  const missing = names.filter((name) => !env[name]);
  if (missing.length === 0 || missing.length === names.length) return;
  ctx.addIssue({ code: 'custom', message: `Set all of ${names.join(', ')} or none; missing ${missing.join(', ')}` });
}

const Env = EnvInput.superRefine((env, ctx) => {
  requireAllOrNone(env, LOKI_VARIABLES, ctx);
  requireAllOrNone(env, BUCKET_VARIABLES, ctx);
  requireAllOrNone(env, ['TEST_PHONES', 'TEST_OTP_CODE'], ctx);
}).transform((env) => ({
  ...env,
  TEST_PHONES: env.TEST_PHONES?.split(',') ?? [],
  LOG_LEVEL: env.LOG_LEVEL ?? defaultLogLevel(env.NODE_ENV),
  SENTRY_ENVIRONMENT: env.SENTRY_ENVIRONMENT ?? env.NODE_ENV,
}));

export type Env = z.infer<typeof Env>;

/** Validates environment variables once at startup; a bad value stops the server with a clear message. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = Env.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  if (result.data.NODE_ENV === 'production') {
    for (const name of ['DATABASE_URL', 'API_URL', 'AUTH_SECRET', ...BUCKET_VARIABLES]) {
      if (!source[name]) throw new Error(`Invalid environment variables:\n${name} is required in production`);
    }
    // Coordinates travel over TLS only (#900): the addresses clients are given and the origin cookies are for are https.
    for (const name of ['API_URL', 'WEB_ORIGIN'] as const) {
      if (new URL(result.data[name]).protocol !== 'https:') {
        throw new Error(`Invalid environment variables:\n${name} must be an https address in production`);
      }
    }
  }
  return result.data;
}
