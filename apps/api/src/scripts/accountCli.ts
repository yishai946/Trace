import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { z } from 'zod';
import { createAuth, resetPassword, type Auth } from '../auth';
import { createDb } from '../db';
import { loadEnv } from '../env';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';

// What auth:create-commander and auth:create-admin share: neither account type has a public sign-up (UC-C01,
// decision 118). Asks for whatever was not passed as --email, --name or --password.

const Args = z.object({
  email: z.email(),
  name: z.string().trim().min(1),
  password: z.string().min(12, 'Use a password of at least 12 characters'),
});

const flags = Object.fromEntries(
  process.argv.slice(2).flatMap((arg, i, all) => (arg.startsWith('--') ? [[arg.slice(2), all[i + 1] ?? '']] : [])),
);

async function askMissing(given: Record<string, string>, keys: string[]): Promise<Record<string, string>> {
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: stdin, output, terminal: true });
  const answers = { ...given };
  for (const key of keys) {
    if (key in answers) continue;
    // readline must own the label: it redraws the line and would erase one written around it.
    const answer = rl.question(key === 'password' ? 'password (hidden, 12+ characters): ' : `${key}: `);
    hidden = key === 'password';
    answers[key] = await answer;
    if (hidden) stdout.write('\n');
    hidden = false;
  }
  rl.close();
  return answers;
}

/** Reads the account's details from the flags or prompts, then creates it with `create` in the configured database. */
export async function runCreateAccount(
  label: string,
  create: (auth: Auth, input: z.infer<typeof Args>) => Promise<string>,
) {
  const args = Args.safeParse(stdin.isTTY ? await askMissing(flags, Object.keys(Args.shape)) : flags);
  if (!args.success) {
    console.error(`Invalid arguments:\n${z.prettifyError(args.error)}`);
    process.exit(1);
  }

  const env = loadEnv();
  const { db, close } = createDb(env.DATABASE_URL);
  try {
    const auth = createAuth({ env, db, sendOtp: async () => {} });
    await create(auth, args.data);
    console.info(`Created ${label} ${args.data.email} in the database at ${new URL(env.DATABASE_URL).host}.`);
  } finally {
    await close();
  }
}

const ResetArgs = Args.pick({ email: true, password: true });

/** Gives the email account a new password and signs it out everywhere (for an admin who forgot theirs). */
export async function runResetPassword() {
  const args = ResetArgs.safeParse(stdin.isTTY ? await askMissing(flags, Object.keys(ResetArgs.shape)) : flags);
  if (!args.success) {
    console.error(`Invalid arguments:\n${z.prettifyError(args.error)}`);
    process.exit(1);
  }

  const env = loadEnv();
  const { db, close } = createDb(env.DATABASE_URL);
  try {
    const auth = createAuth({ env, db, sendOtp: async () => {} });
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, args.data.email.toLowerCase()));
    if (!user || !(await resetPassword(auth, user.id, args.data.password))) {
      console.error(`No email account ${args.data.email} in the database at ${new URL(env.DATABASE_URL).host}.`);
      process.exit(1);
    }
    console.info(`Reset the password of ${args.data.email}; it is signed out everywhere.`);
  } finally {
    await close();
  }
}
