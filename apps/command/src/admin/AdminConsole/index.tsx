import type { SessionUser } from '@trace/schemas';
import { useState } from 'react';
import { useSignOut } from '../../auth';
import { ProfileMenu } from '../../components/ProfileMenu';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useOnline } from '../../hooks/useOnline';
import { AdminMissionsPage } from '../AdminMissionsPage';
import styles from './AdminConsole.module.css';

/** The admin's screens. Each is a tab of the bar; more are added with the screens that need them. */
const VIEWS = [{ id: 'missions', label: 'מסעות' }] as const;
type ViewId = (typeof VIEWS)[number]['id'];

/** What an admin (מנהל כוח) sees after signing in: all missions and the summary of them, never a mission's own screen. */
export function AdminConsole({ user }: { user: SessionUser }) {
  const [view, setView] = useState<ViewId>('missions');
  const signOut = useSignOut();
  const online = useOnline();
  return (
    <div className={styles.console}>
      <header className={styles.bar}>
        <span className={styles.brand}>Trace</span>
        <nav className={styles.nav} aria-label="ניהול">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={styles.tab}
              aria-current={view === item.id ? 'page' : undefined}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className={styles.end}>
          <ThemeToggle />
          <ProfileMenu
            user={user}
            canSignOut={online}
            signingOut={signOut.isPending}
            signOutFailed={signOut.isError}
            onSignOut={() => signOut.mutate()}
          />
        </div>
      </header>
      <main className={styles.content}>{view === 'missions' && <AdminMissionsPage />}</main>
    </div>
  );
}
