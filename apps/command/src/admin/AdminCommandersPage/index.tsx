import { useState } from 'react';
import { Button } from '../../components/Button';
import { ListState } from '../../components/ListState';
import { useAdminCommanders } from '../adminQueries';
import { CreateCommanderForm } from './CreateCommanderForm';
import { ResetPasswordForm } from './ResetPasswordForm';
import styles from './AdminCommandersPage.module.css';

/** The commanders and the form that opens a new account for one (UC-C31). */
export function AdminCommandersPage() {
  const commanders = useAdminCommanders();
  const [resetting, setResetting] = useState<string | null>(null);
  return (
    <section className={styles.page} aria-label="מנהלי מסע">
      <h1 className={styles.title}>מנהלי מסע</h1>
      <CreateCommanderForm />
      <ListState
        items={commanders.data}
        loadFailed={commanders.isError}
        onRetry={() => void commanders.refetch()}
        className={styles.notice}
        text={{ failed: 'לא ניתן לטעון את מנהלי המסע.', loading: 'טוען…', empty: 'עדיין אין מנהלי מסע.' }}
      >
        {(items) => (
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">שם</th>
                <th scope="col">אימייל</th>
                <th scope="col">מסעות פעילים</th>
                <th scope="col">
                  <span className={styles.hidden}>פעולות</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.flatMap((c) => [
                <tr key={c.id}>
                  <th scope="row">{c.name}</th>
                  <td dir="ltr" className={styles.email}>
                    {c.email}
                  </td>
                  <td>{c.activeMissions}</td>
                  <td>
                    <Button
                      size="sm"
                      aria-expanded={resetting === c.id}
                      onPress={() => setResetting(resetting === c.id ? null : c.id)}
                    >
                      איפוס סיסמה
                    </Button>
                  </td>
                </tr>,
                ...(resetting === c.id
                  ? [
                      <tr key={`${c.id}-reset`}>
                        <td colSpan={4}>
                          <ResetPasswordForm commander={c} onClose={() => setResetting(null)} />
                        </td>
                      </tr>,
                    ]
                  : []),
              ])}
            </tbody>
          </table>
        )}
      </ListState>
    </section>
  );
}
