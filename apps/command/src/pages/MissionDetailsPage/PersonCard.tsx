import { useId, type ComponentProps } from 'react';
import { PersonFields } from './PersonFields';
import { PhotoColumn } from './PhotoColumn';
import styles from './MissionDetailsPage.module.css';

type PersonCardProps = ComponentProps<typeof PersonFields> & {
  photo: ComponentProps<typeof PhotoColumn>;
};

/** "פרטי הנעדר": the photo and, beside it, the short fields of the mission and the person. */
export function PersonCard({ photo, ...fields }: PersonCardProps) {
  const heading = useId();
  return (
    <section className={`${styles.tile} ${styles.person}`} role="group" aria-labelledby={heading}>
      <h2 id={heading} className={styles.cardTitle}>
        פרטי הנעדר
      </h2>
      <div className={styles.personBody}>
        <PhotoColumn {...photo} />
        <PersonFields {...fields} />
      </div>
    </section>
  );
}
