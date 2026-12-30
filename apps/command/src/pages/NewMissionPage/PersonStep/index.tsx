import type { LngLat } from '@trace/geo';
import { PhotoPicker } from '../../../components/PhotoPicker';
import { TextField } from '../../../components/TextField';
import { ageError } from '../../../mission/missingPersonForm';
import { NowStrip } from '../NowStrip';
import type { NewMissionForm } from '../newMissionForm';
import styles from './PersonStep.module.css';
import { ProfileCard } from './ProfileCard';
import type { ProfileRun } from './ProfileCard/useProfileRun';

interface PersonStepProps {
  form: NewMissionForm;
  photo: File | null;
  lkp: LngLat | null;
  onChange: (changes: Partial<NewMissionForm>) => void;
  onPhoto: (photo: File | null) => void;
  profileRun: ProfileRun;
}

/**
 * Step 2: the missing person. Nothing here is needed to open the mission: the commander completes it later. The admin
 * does not see these details again after the mission is created (decision 119), so the last step shows them once.
 */
export function PersonStep({ form, photo, lkp, onChange, onPhoto, profileRun }: PersonStepProps) {
  return (
    <>
      <NowStrip>פרטי הנעדר (אפשר לדלג)</NowStrip>
      <div className={styles.row}>
        <TextField
          className={styles.name}
          label="שם הנעדר"
          value={form.personName}
          onChange={(personName) => onChange({ personName })}
          maxLength={120}
        />
        <TextField
          className={styles.age}
          label="גיל"
          inputMode="numeric"
          value={form.age}
          onChange={(value) => onChange({ age: value })}
          isInvalid={Boolean(ageError(form.age))}
          errorMessage={ageError(form.age)}
        />
      </div>
      <TextField
        label="תיאור ולבוש"
        rows={2}
        value={form.description}
        onChange={(description) => onChange({ description })}
      />
      <PhotoPicker className={styles.photo} photo={photo} onChange={onPhoto} />
      <details className={styles.more}>
        <summary>מידע נוסף</summary>
        <TextField
          label="מידע רלוונטי נוסף"
          rows={2}
          value={form.additionalInfo}
          onChange={(additionalInfo) => onChange({ additionalInfo })}
        />
      </details>
      <ProfileCard profile={form} run={profileRun} lkp={lkp} onChange={onChange} />
    </>
  );
}
