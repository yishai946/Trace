import { useId, type ComponentProps } from 'react';
import { PersonFields } from './PersonFields';
import { PhotoColumn } from './PhotoColumn';
import styles from './MissionDetailsPage.module.css';

type PersonCardProps = ComponentProps<typeof PersonFields> & {
  photo: ComponentProps<typeof PhotoColumn>;
};

/** "פרטי הנעדר": the mission's and the person's fields, with the photo in a column beside them. */
export function PersonCard({ photo, ...fields }: PersonCardProps) {
  const heading = useId();
  return (
    <section className={styles.person} role="group" aria-labelledby={heading}>
      <div className={styles.personFields}>
        <h2 id={heading} className={styles.cardTitle}>
          פרטי הנעדר
        </h2>
        <PersonFields {...fields} />
      </div>
      <PhotoColumn {...photo} />
    </section>
  );
}
