import { useAdminCommanders } from '../../../admin/adminQueries';
import { NowStrip } from '../NowStrip';
import type { NewMissionForm } from '../newMissionForm';
import type { StepNumber } from '../useNewMissionForm';
import { CommanderList } from './CommanderList';
import styles from './OpenStep.module.css';
import { Summary } from './Summary';

interface OpenStepProps {
  form: NewMissionForm;
  photo: File | null;
  commanderId: string;
  onCommander: (id: string) => void;
  onEdit: (step: StepNumber) => void;
}

/** Step 3: who runs the mission, and a last look at what will be opened. */
export function OpenStep({ form, photo, commanderId, onCommander, onEdit }: OpenStepProps) {
  const commanders = useAdminCommanders();
  return (
    <>
      <NowStrip detail="אחרי הפתיחה הפרטים לא יוצגו לכם שוב">בחרו מנהל מסע ובדקו את הסיכום</NowStrip>
      <section className={styles.section} aria-label="מנהל המסע">
        <h3 className={styles.title}>מנהל המסע</h3>
        <CommanderList
          commanders={commanders.data ?? []}
          loading={commanders.isPending}
          failed={commanders.isError}
          value={commanderId}
          onChange={onCommander}
        />
      </section>
      <Summary form={form} photo={photo} onEdit={onEdit} />
    </>
  );
}
