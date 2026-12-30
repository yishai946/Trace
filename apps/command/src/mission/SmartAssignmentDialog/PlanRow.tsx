import type { PlanLine } from '@trace/domain';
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
}

/** What the chosen area does to the searcher, in a word. */
function changeText(participant: Participant, value: string, areas: readonly MissionPolygon[]) {
  if (!value || value === participant.polygonId) return participant.polygonId ? 'נשאר' : '';
  if (!participant.polygonId) return 'שיבוץ';
  const from = areas.find((area) => area.id === participant.polygonId)?.name;
  return from ? `העברה מ-${from}` : 'העברה';
}

export function PlanRow({ participant, areas, line, noneReason, value, onChange }: PlanRowProps) {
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
        {planned &&
          line.warnings.map((warning) => (
            <span key={warning} className={styles.warning}>
              {WARNING_TEXT[warning]}
            </span>
          ))}
      </span>
    </li>
  );
}
