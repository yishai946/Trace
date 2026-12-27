import type { AdminMe } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { users } from '../../db/schema';
import { unauthenticated } from '../../errors';

/** The admin's own name and email. */
export async function getAdminMe(db: Db, userId: string): Promise<AdminMe> {
  const [admin] = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, userId));
  if (!admin) throw unauthenticated();
  return admin;
}
