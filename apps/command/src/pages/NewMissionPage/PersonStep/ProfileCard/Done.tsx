import { MOBILITY_LABELS, MOBILITY_LEVELS, TERRAIN_TYPE_LABELS, lpbCategory, type TerrainType } from '@trace/domain';
import { choose } from '../../../../choose';
import { Button } from '../../../../components/Button';
import type { ProfileFormFields } from '../../../../mission/missingPersonForm';
import styles from './ProfileCard.module.css';

interface DoneProps {
  profile: ProfileFormFields;
  /** The ground type worked out from the last known point, if it is known. */
  ground: TerrainType | null;
  onRedo: () => void;
}

/** The profile as approved: the category, the mobility and the ground, with a way to run the questionnaire again. */
export function Done({ profile, ground, onRedo }: DoneProps) {
  const mobility = choose(MOBILITY_LEVELS, profile.mobility, null);
  const rows: [string, string][] = [
    ['קטגוריה', lpbCategory(profile.lpbCategory)?.nameHe ?? ''],
    ['ניידות', mobility ? MOBILITY_LABELS[mobility] : ''],
    ['סוג שטח', ground ? TERRAIN_TYPE_LABELS[ground] : ''],
  ];
  return (
    <>
      <div className={styles.facts}>
        {rows
          .filter(([, value]) => value)
          .map(([key, value]) => (
            <div key={key} className={styles.fact}>
              <span className={styles.factKey}>{key}</span>
              <span>{value}</span>
            </div>
          ))}
      </div>
      <div className={styles.row}>
        <Button size="sm" onPress={onRedo}>
          שאלון מחדש
        </Button>
      </div>
    </>
  );
}
