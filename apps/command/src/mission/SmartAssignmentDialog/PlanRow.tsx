import type { PlanLine, PlanWarning } from '@trace/domain';
import type { MissionPolygon, Participant } from '@trace/schemas';
import { CallsignChip } from '../../components/CallsignChip';
import { SelectField } from '../../components/SelectField';
import styles from './SmartAssignmentDialog.module.css';
import { reasonText, WARNING_TEXT } from './text';

export interface PlanRowProps {
  participant: Participant;
  areas: readonly MissionPolygon[];
  /** The plan's line; undefined for a searcher it found no area for. */
  line: PlanLine | undefined;
  /** Why the plan found none. */
  noneReason: string | undefined;
  /** The area chosen now, or empty to leave the searcher as they are. */
  value: string;
  onChange: (areaId: string) => void;
  /** Why the line will not be sent, when the mission changed since the proposal. */
  stale: string | null;
  /** The choice leaves this searcher inexperienced and alone on steep ground. */
  alone: boolean;
  /** What holds for the searcher whatever area is chosen: location, battery, a search under way. */
  warnings: readonly PlanWarning[];
}

/** What the chosen area does to the searcher, in a word. */
function changeText(participant: Participant, value: string, areas: readonly MissionPolygon[]) {
  if (!value || value === participant.polygonId) return participant.polygonId ? 'נשאר' : '';
  if (!participant.polygonId) return 'שיבוץ';
  const from = areas.find((area) => area.id === participant.polygonId)?.name;
  return from ? `העברה מ-${from}` : 'העברה';
}

export function PlanRow(props: PlanRowProps) {
  const { participant, areas, line, noneReason, value, onChange, stale, alone, warnings } = props;
  const planned = line && line.areaId === value;
  const change = changeText(participant, value, areas);
  return (
    <li className={styles.row}>
      <span className={styles.who}>
        <CallsignChip callsign={participant.callsign} />
        <span className={styles.name}>{participant.name}</span>
      </span>
      <SelectField
        className={styles.area}
        label={`אזור ל${participant.name}`}
        hideLabel
        noneLabel="בלי שינוי"
        value={value}
        onChange={onChange}
        options={areas.map((area) => ({ id: area.id, label: area.name }))}
      />
      <span className={styles.why}>
        {change && <strong className={styles.change}>{change}</strong>}
        <span>{planned ? reasonText(line) : value ? 'נבחר ידנית' : noneReason}</span>
        {warnings.map((warning) => (
          <span key={warning} className={styles.warning}>
            {WARNING_TEXT[warning]}
          </span>
        ))}
        {alone && <span className={styles.warning}>{WARNING_TEXT.alone_on_steep}</span>}
        {stale && <span className={styles.warning}>לא יישלח: {stale}</span>}
      </span>
    </li>
  );
}
