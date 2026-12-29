import { PHOTO_TYPES } from '@trace/domain';
import { Button as AriaButton, FileTrigger } from 'react-aria-components';
import { Button } from '../Button';
import { UploadIcon } from './UploadIcon';
import { PhotoLightbox } from '../PhotoLightbox';
import styles from './PhotoPicker.module.css';
import { usePhotoChoice } from './usePhotoChoice';

export { PHOTO_ERROR, PHOTO_READ_ERROR } from './usePhotoChoice';

interface PhotoPickerProps {
  /** A new photo the commander chose, not uploaded yet. */
  photo: File | null;
  onChange: (photo: File | null) => void;
  /** The photo the mission already has (`missingPerson.photoUrl`), shown until a new one is chosen. */
  currentUrl?: string | null;
  /** The mission ended: the photo is shown without the buttons. */
  readOnly?: boolean;
  /** Sizes the picker where its layout is not the column it was made for. */
  className?: string;
}

/**
 * The missing person's photo, optional (decision 1). It is shrunk in the browser before it is kept (see shrinkPhoto),
 * and the server checks the file again when it is uploaded.
 */
export function PhotoPicker({ photo, onChange, currentUrl = null, readOnly = false, className }: PhotoPickerProps) {
  const { error, preview, choose } = usePhotoChoice(photo, onChange);
  const src = preview ?? currentUrl;
  const root = [styles.photo, className].filter(Boolean).join(' ');
  if (readOnly) {
    return (
      <div className={root}>
        {src ? (
          <PhotoLightbox src={src} alt="תמונת הנעדר" imageClassName={styles.photoImage} />
        ) : (
          <div className={styles.photoEmpty} aria-hidden="true">
            תמונה
          </div>
        )}
      </div>
    );
  }
  return (
    <div className={root}>
      {/* The square is the upload button, for a first photo and for another one. */}
      <FileTrigger acceptedFileTypes={[...PHOTO_TYPES]} onSelect={(files) => void choose(files)}>
        <AriaButton className={styles.square} aria-label={src ? 'החלפת תמונה' : 'הוספת תמונה'}>
          {src ? (
            <>
              <img className={styles.photoImage} src={src} alt="תמונת הנעדר" />
              <span className={styles.squareHint}>לחצו להחלפה</span>
            </>
          ) : (
            <span className={styles.photoEmpty}>
              <UploadIcon />
              לחצו כאן להעלאת תמונה
            </span>
          )}
        </AriaButton>
      </FileTrigger>
      {photo && (
        <Button variant="danger-outline" onPress={() => onChange(null)}>
          הסר
        </Button>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
