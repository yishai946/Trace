import { desc, eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { verifications } from '../../db/schema';
import type { Env } from '../../env';

/**
 * For a test phone, replaces the random code Better Auth just stored with TEST_OTP_CODE, so the usual checks (attempts,
 * expiry) still apply. Returns false for any other phone, which gets a real code.
 */
export async function fixTestPhoneCode(db: Db, env: Env, phone: string): Promise<boolean> {
  if (!env.TEST_OTP_CODE || !env.TEST_PHONES.includes(phone)) return false;
  const [row] = await db
    .select({ id: verifications.id })
    .from(verifications)
    .where(eq(verifications.identifier, phone))
    .orderBy(desc(verifications.createdAt))
    .limit(1);
  if (!row) throw new Error('The sign-in code was not stored before it was sent');
  // Same shape Better Auth stores: the code, then the failed attempts so far.
  await db
    .update(verifications)
    .set({ value: `${env.TEST_OTP_CODE}:0` })
    .where(eq(verifications.id, row.id));
  return true;
}
