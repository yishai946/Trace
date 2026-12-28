import { useId } from 'react';
import { TextField } from '../../components/TextField';
import type { MissionDetailsForm } from './missionDetailsForm';
import styles from './MissionDetailsPage.module.css';

interface DescriptionCardProps {
  form: MissionDetailsForm;
  readOnly: boolean;
  update: (changes: Partial<MissionDetailsForm>) => void;
}

/** The two free-text fields side by side in a tile of their own: the description and clothing, and the other details. */
export function DescriptionCard({ form, readOnly, update }: DescriptionCardProps) {
  const heading = useId();
  return (
    <section className={`${styles.tile} ${styles.descriptionTile}`} role="group" aria-labelledby={heading}>
      <h2 id={heading} className={styles.hidden}>
        תיאור
      </h2>
      <div className={styles.descs}>
        <TextField
          label="תיאור ולבוש"
          rows={3}
          isReadOnly={readOnly}
          value={form.description}
          onChange={(description) => update({ description })}
        />
        <TextField
          label="מידע רלוונטי"
          rows={3}
          isReadOnly={readOnly}
          value={form.additionalInfo}
          onChange={(additionalInfo) => update({ additionalInfo })}
        />
      </div>
    </section>
  );
}
