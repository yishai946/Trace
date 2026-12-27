import { z } from 'zod';

/** GET /api/admin/me: the signed-in admin (מנהל כוח). */
export const AdminMe = z.object({ id: z.string(), name: z.string(), email: z.string() }).meta({ id: 'AdminMe' });
export type AdminMe = z.infer<typeof AdminMe>;
