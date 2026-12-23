import { PHOTO_TYPES } from '@trace/domain';
import { useId } from 'react';
import { FileTrigger } from 'react-aria-components';
import { Button } from '../../components/Button';
import { PhotoLightbox } from '../../components/PhotoLightbox';
import { UploadIcon } from '../../components/PhotoPicker/UploadIcon';
import { usePhotoChoice } from '../../components/PhotoPicker/usePhotoChoice';
import styles from './MissionDetailsPage.module.css';

interface PhotoColumnProps {
  /** A new photo the commander chose, not uploaded yet. */
  photo: File | null;
  onChange: (photo: File | null) => void;
  /** The photo the mission already has, shown until a new one is chosen. */
  currentUrl: string | null;
  /** The mission ended: the photo is shown without the buttons. */
  readOnly: boolean;
}

/** The missing person's photo in a column of its own beside the fields, 4:5, the one thing searchers need most. */
export function PhotoColumn({ photo, onChange, currentUrl, readOnly }: PhotoColumnProps) {
  const heading = useId();
  const { error, preview, choose } = usePhotoChoice(photo, onChange);
  const src = preview ?? currentUrl;
  return (
    <div className={styles.photoColumn} role="group" aria-labelledby={heading}>
      <h3 id={heading} className={styles.cardTitle}>
        תמונה
      </h3>
      <div className={styles.photoFrame}>
        {src ? (
          <PhotoLightbox src={src} alt="תמונת הנעדר" className={styles.photoTrigger} imageClassName={styles.photo} />
        ) : (
          <span className={styles.photoEmpty}>אין תמונה</span>
        )}
      </div>
      {!readOnly && (
        <FileTrigger acceptedFileTypes={[...PHOTO_TYPES]} onSelect={(files) => void choose(files)}>
          <Button>
            <UploadIcon />
            {src ? 'החלף תמונה' : 'הוסף תמונה'}
          </Button>
        </FileTrigger>
      )}
      {!readOnly && photo && (
        <Button size="sm" variant="danger-outline" onPress={() => onChange(null)}>
          הסר
        </Button>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <p className={styles.photoHint}>התמונה מוצגת למחפשים בשטח.</p>
    </div>
  );
}
