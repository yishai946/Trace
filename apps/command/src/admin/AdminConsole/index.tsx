import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { SessionUser } from '@trace/schemas';
import { useSignOut } from '../../auth';
import { ProfileMenu } from '../../components/ProfileMenu';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useOnline } from '../../hooks/useOnline';
import { NewMissionPage } from '../../pages/NewMissionPage';
import { AdminCommandersPage } from '../AdminCommandersPage';
import { AdminStatsPage } from '../AdminStatsPage';
import { AdminMapPage } from '../AdminMapPage';
import { AdminMissionsPage } from '../AdminMissionsPage';
import { useAdminNav, VIEWS } from './useAdminNav';
import styles from './AdminConsole.module.css';

/** What an admin (מנהל כוח) sees after signing in: all missions and the summary of them, never a mission's own screen. */
interface AdminConsoleProps {
  user: SessionUser;
  /** The map a new mission's points are placed on. */
  provider: MapProvider;
  themeId: ThemeId;
}

export function AdminConsole({ user, provider, themeId }: AdminConsoleProps) {
  const { view, creating, openView, openCreate, closeCreate } = useAdminNav();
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
              onClick={() => openView(item.id)}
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
        {view === 'missions' && <AdminMissionsPage canCreate={online} onNew={openCreate} />}
        {view === 'map' && <AdminMapPage provider={provider} themeId={themeId} />}
        {view === 'stats' && <AdminStatsPage />}
        {view === 'commanders' && <AdminCommandersPage />}
      </main>
      {creating && (
        <div className={styles.creating}>
          <NewMissionPage
            provider={provider}
            themeId={themeId}
            online={online}
            onCancel={closeCreate}
            onCreated={closeCreate}
          />
        </div>
      )}
    </div>
  );
}
