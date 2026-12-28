import { Button as AriaButton, DialogTrigger } from 'react-aria-components';
import { Button } from '../Button';
import { CloseIcon } from '../icons';
import { ModalDialog } from '../ModalDialog';
import styles from './PhotoLightbox.module.css';

export interface PhotoLightboxProps {
  src: string;
  /** What the photo shows ("תמונת הדיווח"); it also names the dialog. */
  alt: string;
  /** Sizes the small photo (the thumbnail). */
  imageClassName?: string;
  className?: string;
}

/** A photo that enlarges in a dialog over the screen when pressed, instead of opening a browser tab. */
export function PhotoLightbox({ src, alt, imageClassName, className }: PhotoLightboxProps) {
  return (
    <DialogTrigger>
      <AriaButton
        aria-haspopup="dialog"
        aria-label={`הגדל ${alt}`}
        className={[styles.trigger, className].filter(Boolean).join(' ')}
      >
        <img className={imageClassName} src={src} alt={alt} />
      </AriaButton>
      <ModalDialog label={alt} modalClassName={styles.modal} dialogClassName={styles.dialog}>
        {(close) => (
          <>
            <img className={styles.large} src={src} alt={alt} />
            <Button className={styles.close} variant="icon" aria-label="סגור" onPress={close}>
              <CloseIcon />
            </Button>
          </>
        )}
      </ModalDialog>
    </DialogTrigger>
  );
}
