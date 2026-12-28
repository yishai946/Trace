import { Button } from '../../components/Button';
import styles from '../App.module.css';

/** What the commander sees when a screen fails: a notice and a reload, not a blank console. */
export function ErrorNotice() {
  return (
    <main className={styles.screen}>
      <div className={styles.sessionError}>
        <p role="alert">משהו השתבש במסך. הנתונים נשמרו, אפשר לטעון מחדש.</p>
        <Button onPress={() => window.location.reload()}>טען מחדש</Button>
      </div>
    </main>
  );
}
