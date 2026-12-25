import { useId } from 'react';
import type { Mission } from '@trace/schemas';
import { ProfileFields } from '../../mission/ProfileFields';
import { profileSummary } from '../../mission/ProfileFields/profileSummary';
import type { ProfileFormFields } from '../../mission/missingPersonForm';
import styles from './MissionDetailsPage.module.css';

interface ProfileCardProps {
  mission: Mission;
  form: ProfileFormFields;
  readOnly: boolean;
  update: (changes: Partial<ProfileFormFields>) => void;
}

/** "פרופיל התנהגותי" (UC-C21): the saved profile in a line, and its fields; shown, not editable, once the mission ended. */
export function ProfileCard({ mission, form, readOnly, update }: ProfileCardProps) {
  const heading = useId();
  return (
    <section className={styles.profile} role="group" aria-labelledby={heading}>
      <h2 id={heading} className={styles.cardTitle}>
        פרופיל התנהגותי
      </h2>
      <p className={styles.profileSummary}>{profileSummary(mission.missingPerson.profile)}</p>
      <ProfileFields values={form} onChange={update} readOnly={readOnly} />
    </section>
  );
}
