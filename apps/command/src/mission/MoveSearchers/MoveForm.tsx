import type { MissionPolygon, Participant } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import { SelectField } from '../../components/SelectField';
import { useRequestMoves, useSosList } from '../missionQueries';
import { moveBlock, moveErrorMessage, moveLines, moveOptions, STAY } from '../moveView';
import styles from './MoveSearchers.module.css';

interface MoveFormProps {
  polygon: MissionPolygon;
  polygons: readonly MissionPolygon[];
  assigned: Participant[];
  onDone: () => void;
}

export function MoveForm({ polygon, polygons, assigned, onDone }: MoveFormProps) {
  const [choices, setChoices] = useState<Record<string, string>>({});
  const sos = useSosList(polygon.missionId);
  const request = useRequestMoves(polygon.missionId);
  const options = moveOptions(polygons, polygon.id);
  const movable = assigned.filter((p) => !moveBlock(p, sos.data ?? []));
  // A choice made for a searcher who has since left the list, gone offline or called SOS is not sent.
  const lines = moveLines(choices).filter((line) => movable.some((p) => p.id === line.participantId));
  const chooseForAll = (choice: string) => setChoices(Object.fromEntries(movable.map((p) => [p.id, choice])));
  const shared = movable.every((p) => choices[p.id] === choices[movable[0]?.id ?? '']);

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        request.mutate(lines, { onSuccess: onDone });
      }}
    >
      {polygon.coverage !== null && <p className={styles.note}>נסרקו {Math.round(polygon.coverage)}% מהאזור.</p>}
      {movable.length > 1 && (
        <SelectField
          label="כולם"
          value={shared ? (choices[movable[0]?.id ?? ''] ?? STAY) : STAY}
          onChange={chooseForAll}
          options={options}
          noneLabel="בחירה לכל אחד"
        />
      )}
      <ul className={styles.list}>
        {assigned.map((searcher) => {
          const block = moveBlock(searcher, sos.data ?? []);
          return (
            <li key={searcher.id} className={styles.row}>
              <CallsignChip callsign={searcher.callsign} />
              <span className={styles.name}>{searcher.name}</span>
              {block ? (
                <span className={styles.note}>{block}, לא מועבר</span>
              ) : (
                <SelectField
                  className={styles.choice}
                  label={`לאן להעביר את ${searcher.name}`}
                  hideLabel
                  value={choices[searcher.id] ?? STAY}
                  onChange={(choice) => setChoices((current) => ({ ...current, [searcher.id]: choice }))}
                  options={options}
                  noneLabel="ללא שינוי"
                />
              )}
            </li>
          );
        })}
      </ul>
      <p className={styles.note}>
        המחפש מקבל הודעה קריטית ומועבר כשהוא מאשר אותה. עד אז הוא נשאר באזור הזה. הכיסוי והמסלולים נשמרים.
      </p>
      {request.isError && (
        <p role="alert" className={styles.error}>
          {moveErrorMessage(request.error)}
        </p>
      )}
      <span className={styles.actions}>
        {/* An SOS not yet read is not the same as no SOS: the server refuses it either way. */}
        <Button type="submit" variant="primary" isDisabled={lines.length === 0 || request.isPending || sos.isPending}>
          {request.isPending ? 'שולח…' : 'שלח לאישור המחפשים'}
        </Button>
        <Button onPress={onDone}>ביטול</Button>
      </span>
    </form>
  );
}
