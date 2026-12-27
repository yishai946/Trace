import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { SessionUser } from '@trace/schemas';
import { useState } from 'react';
import { useSignOut } from '../../auth';
import { ProfileMenu } from '../../components/ProfileMenu';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useOnline } from '../../hooks/useOnline';
import { NewMissionPage } from '../../pages/NewMissionPage';
import { AdminCommandersPage } from '../AdminCommandersPage';
import { AdminStatsPage } from '../AdminStatsPage';
import { AdminMapPage } from '../AdminMapPage';
import { AdminMissionsPage } from '../AdminMissionsPage';
import styles from './AdminConsole.module.css';

/** The admin's screens. Each is a tab of the bar; more are added with the screens that need them. */
const VIEWS = [
  { id: 'missions', label: 'מסעות' },
  { id: 'map', label: 'מפה' },
  { id: 'stats', label: 'סטטיסטיקות' },
  { id: 'commanders', label: 'מנהלי מסע' },
] as const;
type ViewId = (typeof VIEWS)[number]['id'];

/** What an admin (מנהל כוח) sees after signing in: all missions and the summary of them, never a mission's own screen. */
interface AdminConsoleProps {
  user: SessionUser;
  /** The map a new mission's points are placed on. */
  provider: MapProvider;
  themeId: ThemeId;
}

export function AdminConsole({ user, provider, themeId }: AdminConsoleProps) {
  const [view, setView] = useState<ViewId>('missions');
  const [creating, setCreating] = useState(false);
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
      <main className={styles.content}>
        {view === 'missions' && <AdminMissionsPage canCreate={online} onNew={() => setCreating(true)} />}
        {view === 'map' && <AdminMapPage provider={provider} themeId={themeId} />}
        {view === 'stats' && <AdminStatsPage />}
        {view === 'commanders' && <AdminCommandersPage />}
      </main>
      {creating && (
        <div className={styles.creating}>
          <NewMissionPage
            admin
            provider={provider}
            themeId={themeId}
            online={online}
            onCancel={() => setCreating(false)}
            onCreated={() => setCreating(false)}
          />
        </div>
      )}
    </div>
  );
}
