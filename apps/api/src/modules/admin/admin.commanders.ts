import type { AdminCommander, CreateCommanderBody } from '@trace/schemas';
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import { createCommander, resetPassword, type Auth } from '../../auth';
import type { Db } from '../../db';
import { missions, users } from '../../db/schema';
import { isUniqueViolation } from '../../db/uniqueViolation';
import { emailInUse, notFound } from '../../errors';

/** The commanders an admin may give a mission to, with how many missions each runs now. Never a password or an admin. */
export async function listCommanders(db: Db): Promise<AdminCommander[]> {
  const accounts = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.role, 'commander'))
    .orderBy(asc(users.name));
  const active = await db
    .select({ commanderId: missions.commanderId, total: count() })
    .from(missions)
    .where(inArray(missions.status, ['active', 'paused']))
    .groupBy(missions.commanderId);
  const totals = new Map(active.map((row) => [row.commanderId, row.total]));
  return accounts.map((account) => ({ ...account, activeMissions: totals.get(account.id) ?? 0 }));
}

/** UC-C31: a commander account with an email, a name and the password the admin typed. */
export async function createCommanderAccount(auth: Auth, db: Db, input: CreateCommanderBody): Promise<AdminCommander> {
  const email = input.email.toLowerCase();
  const [taken] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, email)));
  if (taken) throw emailInUse();
  // Two requests can both pass the check above; the unique email settles which one made the account.
  const id = await createCommander(auth, { ...input, email }).catch((error: unknown) => {
    throw isUniqueViolation(error, 'users_email_unique') ? emailInUse() : error;
  });
  return { id, name: input.name, email, activeMissions: 0 };
}

/** An admin gives a commander who forgot their password a new one; the commander is signed out everywhere. */
export async function resetCommanderPassword(auth: Auth, db: Db, commanderId: string, password: string) {
  const [commander] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, commanderId), eq(users.role, 'commander')));
  if (!commander || !(await resetPassword(auth, commander.id, password))) throw notFound('Commander');
}
