import { Button } from '../../../components/Button';
import { Tip } from '../../../components/Tip';
import { icons } from '../../../mission/MissionNav/icons';
import { NavIcon } from '../../../mission/MissionNav/NavIcon';
import styles from './AppBar.module.css';

interface DetailsButtonProps {
  /** The details page is open. */
  current: boolean;
  onPress: () => void;
}

/** The open mission's details page, between the mission and the place search; a second press goes back to the map. */
export function DetailsButton({ current, onPress }: DetailsButtonProps) {
  return (
    <Tip label="פרטי מסע" placement="bottom">
      <Button
        variant="icon"
        className={styles.details}
        aria-label="פרטי מסע"
        aria-current={current ? 'page' : undefined}
        onPress={onPress}
      >
        <NavIcon>{icons.details}</NavIcon>
      </Button>
    </Tip>
  );
}
