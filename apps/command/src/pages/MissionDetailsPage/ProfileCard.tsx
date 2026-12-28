import { useId, useState } from 'react';
import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import { Button } from '../../components/Button';
import { useGroundType } from '../../mission/missionQueries';
import { ProfileFields } from '../../mission/ProfileFields';
import { profileSummary } from '../../mission/ProfileFields/profileSummary';
import { ProfileQuestionnairePanel, useQuestionnaire } from '../../mission/ProfileQuestionnaire';
import { hasCategory, type ProfileFormFields } from '../../mission/missingPersonForm';
import type { MissionDetailsForm } from './missionDetailsForm';
import styles from './MissionDetailsPage.module.css';

interface ProfileCardProps {
  mission: Mission;
  form: MissionDetailsForm;
  readOnly: boolean;
  online: boolean;
  /** The description and extra information as typed now, saved or not: what the questionnaire reads. */
  caseText: string;
  update: (changes: Partial<MissionDetailsForm>) => void;
  /** The map of the destination's location (search and a click on a map); without it the destination has no location field. */
  map?: { provider: MapProvider; themeId: ThemeId };
}

/**
 * "פרופיל התנהגותי" (UC-C21, UC-C22): the saved profile in a line, and its fields once "עריכה" opens them (open from
 * the start while no category is set) beside the button that starts the questionnaire. Only the line once the mission ended.
 */
export function ProfileCard({ mission, form, readOnly, online, caseText, update, map }: ProfileCardProps) {
  const heading = useId();
  const [editing, setEditing] = useState(() => !hasCategory(form));
  const run = useQuestionnaire(mission.id, caseText);
  const ground = useGroundType(mission.id);
  const adopt = (changes: Partial<ProfileFormFields>) => {
    // Only what the questionnaire actually set is reported to the Timeline as taken from it.
    const taken = Object.fromEntries(
      (['lpbCategory', 'mobility'] as const).flatMap((field) => (changes[field] ? [[field, changes[field]]] : [])),
    );
    update({ ...changes, adopted: { ...form.adopted, ...taken } });
  };
  return (
    <section className={`${styles.tile} ${styles.profile}`} role="group" aria-labelledby={heading}>
      <div className={styles.profileHead}>
        <h2 id={heading} className={styles.cardTitle}>
          פרופיל התנהגותי
        </h2>
        {!readOnly && (
          <Button size="sm" aria-expanded={editing} onPress={() => setEditing(!editing)}>
            {editing ? 'סגור עריכה' : 'עריכה'}
          </Button>
        )}
        {!readOnly && (
          <Button size="sm" isDisabled={!online || run.pending || run.phase !== 'idle'} onPress={run.start}>
            {run.pending ? 'מכין שאלה…' : 'שאלון פרופיל'}
          </Button>
        )}
      </div>
      <p className={styles.profileSummary}>{profileSummary(mission.missingPerson.profile)}</p>
      {run.failure && (
        <p className={styles.error} role="alert">
          {run.failure}
        </p>
      )}
      <ProfileQuestionnairePanel run={run} onAdopt={adopt} current={form} />
      {editing && !readOnly && (
        <ProfileFields
          values={form}
          onChange={update}
          readOnly={readOnly}
          inferredGround={ground.data?.reason ?? null}
          destinationMap={map ? { ...map, near: (mission.lkp?.position ?? mission.rallyPoint).coordinates } : undefined}
        />
      )}
    </section>
  );
}
