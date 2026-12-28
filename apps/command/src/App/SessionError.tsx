import { Button } from '../components/Button';
import styles from './App.module.css';

/** The session could not be read, so whether anyone is signed in is not known: not the login screen (UC-C01). */
export function SessionError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className={styles.screen}>
      <div className={styles.sessionError}>
        <p role="alert">אין חיבור לשרת. מנסה שוב.</p>
        <Button onPress={onRetry}>נסה שוב</Button>
      </div>
    </main>
  );
}
