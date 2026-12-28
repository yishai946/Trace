import type { LngLat } from '@trace/geo';
import { useEffect } from 'react';
import { useGroundAt } from '../../../../admin/profileQueries';
import { InfoIcon } from '../../../../components/icons';
import { hasCategory, type ProfileFormFields } from '../../../../mission/missingPersonForm';
import { Idle } from './Idle';
import { Asking } from './Asking';
import { Done } from './Done';
import styles from './ProfileCard.module.css';
import { Review } from './Review';
import { useProfileRun } from './useProfileRun';

interface ProfileCardProps {
  profile: ProfileFormFields;
  age: number | null;
  lkp: LngLat | null;
  onChange: (changes: Partial<ProfileFormFields>) => void;
  /** Whether there are answers that no approval has put into the form yet: leaving would lose them. */
  onUnconfirmed?: (unconfirmed: boolean) => void;
}

/**
 * The behavioural profile (UC-C21, UC-C22): the questionnaire, one question at a time, then the category it came to
 * to approve. Optional. When the classifier is not available the category is chosen by hand, or left for the commander.
 */
export function ProfileCard({ profile, age, lkp, onChange, onUnconfirmed }: ProfileCardProps) {
  const run = useProfileRun(age);
  const ground = useGroundAt(lkp).data?.inferred ?? null;
  const done = hasCategory(profile) && run.phase === 'idle';
  const failed = run.failure !== null && run.phase === 'idle';
  const unconfirmed = run.answered > 0;
  useEffect(() => {
    onUnconfirmed?.(unconfirmed);
    return () => onUnconfirmed?.(false);
  }, [unconfirmed, onUnconfirmed]);
  return (
    <section className={styles.card} aria-label="פרופיל התנהגותי">
      <div className={styles.head}>
        <h3 className={styles.title}>פרופיל התנהגותי</h3>
        <span className={styles.badge} data-tone={done ? 'ok' : undefined}>
          {done ? 'נקבע' : 'אופציונלי'}
        </span>
      </div>
      {failed && (
        <div className={styles.banner} data-tone="warn" role="status">
          <InfoIcon />
          <span>{run.failure}</span>
        </div>
      )}
      {run.phase === 'idle' && !done && (
        <Idle profile={profile} failed={failed} pending={run.pending} onChange={onChange} onStart={run.start} />
      )}
      {run.phase === 'asking' && <Asking run={run} />}
      {run.phase === 'review' && run.state && (
        <Review
          state={run.state}
          current={profile}
          onApprove={(changes) => {
            onChange(changes);
            run.reset();
          }}
          onBack={run.reset}
        />
      )}
      {done && (
        <Done
          profile={profile}
          ground={ground}
          onRedo={() => {
            onChange({ lpbCategory: '', mobility: '', travelDirection: '', destination: '' });
            run.start();
          }}
        />
      )}
    </section>
  );
}
