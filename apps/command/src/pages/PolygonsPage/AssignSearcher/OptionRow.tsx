import { Button as AriaButton } from 'react-aria-components';
import { CallsignChip } from '../../../components/CallsignChip';
import { adviceText } from '../../../mission/assignmentAdvice/adviceText';
import type { AssignOption } from './options';
import styles from './AssignSearcher.module.css';

/** What is worth knowing before picking: where they would leave, that they are offline, or why they suit. */
function hintOf({ from, fit, unreachable }: AssignOption): string {
  if (unreachable) return 'לא מקוון, אפשר להעביר כשיתחבר';
  if (from) return `עובר מ${from}`;
  return fit ? adviceText(fit) : '';
}

export function OptionRow({ option, onPick }: { option: AssignOption; onPick: () => void }) {
  const { participant, unreachable } = option;
  const hint = hintOf(option);
  return (
    <li>
      <AriaButton className={styles.option} onPress={onPick} isDisabled={unreachable}>
        <CallsignChip
          callsign={participant.callsign}
          state={participant.status === 'available' ? 'waiting' : 'normal'}
        />
        <span className={styles.who}>
          <span>{participant.name}</span>
          {hint && <span className={styles.hint}>{hint}</span>}
        </span>
      </AriaButton>
    </li>
  );
}
