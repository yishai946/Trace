import { Button } from '../../components/Button';
import styles from './PhoneReportsPage.module.css';

/** The way to the Sightings screen from the Reports screen: the phone's tab bar has no tab for it. */
export function SightingsLink({ onOpen }: { onOpen: () => void }) {
  return (
    <div className={styles.sightingsLink}>
      <Button variant="secondary" onPress={onOpen}>
        תצפיות ונראה לאחרונה
      </Button>
    </div>
  );
}
