import { useId } from 'react';
import type { Mission } from '@trace/schemas';
import { Button } from '../../components/Button';
import { ProfileFields } from '../../mission/ProfileFields';
import { profileSummary } from '../../mission/ProfileFields/profileSummary';
import { ProfileSuggestionPanel } from '../../mission/ProfileSuggestion';
import { useProfileSuggestion } from '../../mission/ProfileSuggestion/useProfileSuggestion';
import type { ProfileFormFields } from '../../mission/missingPersonForm';
import type { MissionDetailsForm } from './missionDetailsForm';
import styles from './MissionDetailsPage.module.css';

interface ProfileCardProps {
  mission: Mission;
  form: MissionDetailsForm;
  readOnly: boolean;
  online: boolean;
  /** The description and extra information as typed now, saved or not: what the suggestion reads. */
  caseText: string;
  update: (changes: Partial<MissionDetailsForm>) => void;
}

/**
 * "פרופיל התנהגותי" (UC-C21, UC-C22): the saved profile in a line, its fields and a button that suggests values from
 * the description. Shown, not editable, once the mission ended.
 */
export function ProfileCard({ mission, form, readOnly, online, caseText, update }: ProfileCardProps) {
  const heading = useId();
  const { suggestion, pending, failure, request, dismiss } = useProfileSuggestion(mission.id);
  const adopt = (changes: Partial<ProfileFormFields>) =>
    update({ ...changes, adopted: { ...form.adopted, ...changes } });
  return (
    <section className={styles.profile} role="group" aria-labelledby={heading}>
      <div className={styles.profileHead}>
        <h2 id={heading} className={styles.cardTitle}>
          פרופיל התנהגותי
        </h2>
        {!readOnly && (
          <Button size="sm" isDisabled={!online || pending} onPress={() => request(caseText)}>
            {pending ? 'מכין הצעה…' : 'הצע פרופיל'}
          </Button>
        )}
      </div>
      <p className={styles.profileSummary}>{profileSummary(mission.missingPerson.profile)}</p>
      {failure && (
        <p className={styles.error} role="alert">
          {failure}
        </p>
      )}
      {suggestion && <ProfileSuggestionPanel suggestion={suggestion} onAdopt={adopt} onDismiss={dismiss} />}
      <ProfileFields values={form} onChange={update} readOnly={readOnly} />
    </section>
  );
}
