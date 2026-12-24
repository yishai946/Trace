import { isPhotoType, MAX_PHOTO_BYTES } from '@trace/domain';
import { useEffect, useState } from 'react';
import { shrinkPhoto } from './shrinkPhoto';

export const PHOTO_ERROR = 'התמונה צריכה להיות JPEG,‏ PNG או WebP.';
export const PHOTO_READ_ERROR = 'לא ניתן לקרוא את התמונה. נסו תמונה אחרת.';

/**
 * Choosing the missing person's photo: the file is checked and shrunk in the browser before it is kept (see
 * shrinkPhoto), and a new photo gets a preview URL. The server checks the file again when it is uploaded.
 */
export function usePhotoChoice(photo: File | null, onChange: (photo: File | null) => void) {
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // The preview is a browser object URL, released when the photo changes or the screen closes.
  useEffect(() => {
    if (!photo) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL belongs to the photo; clearing it follows the prop
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const choose = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!isPhotoType(file.type)) {
      setError(PHOTO_ERROR);
      return;
    }
    try {
      const small = await shrinkPhoto(file);
      if (small.size > MAX_PHOTO_BYTES) throw new Error('Still too large after shrinking');
      setError(null);
      onChange(small);
    } catch {
      setError(PHOTO_READ_ERROR);
    }
  };

  return { error, preview, choose };
}
