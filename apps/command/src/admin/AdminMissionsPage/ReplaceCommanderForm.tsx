import type { AdminMissionItem } from '@trace/schemas';
import { useState } from 'react';
import { ApiRequestError } from '../../api';
import { Button } from '../../components/Button';
import { SelectField } from '../../components/SelectField';
import { useAdminCommanders, useReplaceCommander } from '../adminQueries';
import styles from './AdminMissionsPage.module.css';

/** The reason the commander was not replaced, in words for the admin. */
function failureText(error: unknown): string {
  if (error instanceof ApiRequestError && error.code === 'MISSION_ENDED')
    return 'המסע כבר הסתיים, ואי אפשר להחליף בו מנהל.';
  if (error instanceof ApiRequestError && error.code === 'NETWORK_ERROR') return 'אין חיבור לשרת. המנהל לא הוחלף.';
  return 'המנהל לא הוחלף. נסו שוב.';
}

interface ReplaceCommanderFormProps {
  mission: AdminMissionItem;
  online: boolean;
  onClose: () => void;
}

/** The choice of the new commander and its confirmation. It is mounted again on every opening, so nothing is kept. */
export function ReplaceCommanderForm({ mission, online, onClose }: ReplaceCommanderFormProps) {
  const [commanderId, setCommanderId] = useState('');
  const commanders = useAdminCommanders();
  const replace = useReplaceCommander(mission.id);
  const others = (commanders.data ?? []).filter((commander) => commander.id !== mission.commander.id);
  return (
    <>
      <p className={styles.hint}>
        {`מנהל המסע כעת: ${mission.commander.name}. אחרי ההחלפה הגישה של ${mission.commander.name} למסע תיפסק מיד.`}
      </p>
      <SelectField
        label="מנהל מסע חדש"
        value={commanderId}
        onChange={setCommanderId}
        options={others.map((commander) => ({ id: commander.id, label: `${commander.name} (${commander.email})` }))}
        noneLabel="בחרו מנהל"
        description={commanders.isPending ? 'טוען מנהלי מסע…' : undefined}
      />
      {commanders.isError && (
        <p className={styles.error} role="alert">
          לא ניתן לטעון את מנהלי המסע.{' '}
          <Button size="sm" onPress={() => void commanders.refetch()}>
            נסו שוב
          </Button>
        </p>
      )}
      {commanders.isSuccess && others.length === 0 && <p className={styles.hint}>אין מנהל מסע נוסף להעביר אליו.</p>}
      {replace.isError && (
        <p className={styles.error} role="alert">
          {failureText(replace.error)}
        </p>
      )}
      {!online && <p className={styles.hint}>אין חיבור. אפשר להחליף כשהחיבור יחזור.</p>}
      <span className={styles.dialogActions}>
        <Button
          variant="primary"
          isDisabled={!commanderId || !online}
          isPending={replace.isPending}
          onPress={() => replace.mutate(commanderId, { onSuccess: onClose })}
        >
          {replace.isPending ? 'מחליף…' : 'החלפת מנהל'}
        </Button>
        <Button onPress={onClose}>חזרה</Button>
      </span>
    </>
  );
}
