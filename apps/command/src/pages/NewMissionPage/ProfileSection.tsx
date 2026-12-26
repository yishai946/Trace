import { ProfileFields } from '../../mission/ProfileFields';
import type { ProfileFormFields } from '../../mission/missingPersonForm';
import styles from './NewMissionPage.module.css';

interface ProfileSectionProps {
  form: ProfileFormFields;
  onChange: (changes: Partial<ProfileFormFields>) => void;
}

/** The missing person's behavioural profile (UC-C21). Nothing in it is required: the mission is created at once. */
export function ProfileSection({ form, onChange }: ProfileSectionProps) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.sectionTitle}>פרופיל התנהגותי</legend>
      <ProfileFields values={form} onChange={onChange} />
    </fieldset>
  );
}
