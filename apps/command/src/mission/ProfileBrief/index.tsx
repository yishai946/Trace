import type { SearcherFieldProfile } from '@trace/schemas';
import { profileBrief } from './brief';
import styles from './ProfileBrief.module.css';

/** The searcher's profile in one line, under their name in a list (UC-C26); "אין פרופיל" while it is empty. */
export function ProfileBrief({ profile }: { profile: SearcherFieldProfile | null | undefined }) {
  return <span className={styles.brief}>{profileBrief(profile)}</span>;
}
