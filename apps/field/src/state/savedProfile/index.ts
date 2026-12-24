import { SearcherFieldProfile } from '@trace/schemas';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

/**
 * The searcher's profile for assignment (UC-F18) as the phone knows it, with any change not sent yet, and whether the
 * searcher closed the invitation to fill it in. Kept on the device, so the screen opens without a connection and a
 * closed invitation stays closed after a restart.
 */
export interface SavedProfile {
  profile: SearcherFieldProfile | null;
  inviteDismissed: boolean;
}

let opened: Promise<SQLiteDatabase> | null = null;

function database(): Promise<SQLiteDatabase> {
  opened ??= openDatabaseAsync('trace-profile.db')
    .then(async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS saved_profile (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          profile TEXT,
          invite_dismissed INTEGER NOT NULL DEFAULT 0
        );
      `);
      return db;
    })
    .catch((error: unknown) => {
      opened = null;
      throw error;
    });
  return opened;
}

/** Every write waits for the one before it, so an older profile cannot land after a newer one. */
let writes: Promise<unknown> = Promise.resolve();
function inOrder(task: () => Promise<void>): Promise<void> {
  const result = writes.then(task, task);
  writes = result.catch(() => undefined);
  return result;
}

function parseProfile(text: string | null): SearcherFieldProfile | null {
  if (!text) return null;
  try {
    const parsed = SearcherFieldProfile.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** What the phone holds; nothing known and the invitation open when nothing was saved or it cannot be read. */
export async function loadSavedProfile(): Promise<SavedProfile> {
  try {
    await writes;
    const db = await database();
    const row = await db.getFirstAsync<{ profile: string | null; invite_dismissed: number }>(
      'SELECT profile, invite_dismissed FROM saved_profile WHERE id = 1',
    );
    return { profile: parseProfile(row?.profile ?? null), inviteDismissed: row?.invite_dismissed === 1 };
  } catch {
    return { profile: null, inviteDismissed: false };
  }
}

/** Keeps the profile as it is now. Never throws: the screen already holds it in memory. */
export function saveProfileCopy(profile: SearcherFieldProfile): Promise<void> {
  return inOrder(async () => {
    const db = await database();
    await db.runAsync(
      `INSERT INTO saved_profile (id, profile) VALUES (1, ?)
       ON CONFLICT (id) DO UPDATE SET profile = excluded.profile`,
      JSON.stringify(profile),
    );
  }).catch(() => undefined);
}

/** The searcher closed the invitation: it does not come back, also after a restart (UC-F18). */
export function dismissProfileInvite(): Promise<void> {
  return inOrder(async () => {
    const db = await database();
    await db.runAsync(
      `INSERT INTO saved_profile (id, invite_dismissed) VALUES (1, 1)
       ON CONFLICT (id) DO UPDATE SET invite_dismissed = 1`,
    );
  }).catch(() => undefined);
}

/** Forgets the profile and the invitation, e.g. at sign-out: they belong to this searcher. */
export function clearSavedProfile(): Promise<void> {
  return inOrder(async () => {
    const db = await database();
    await db.runAsync('DELETE FROM saved_profile');
  }).catch(() => undefined);
}
