import { fitWithin, PHOTO_JPEG_QUALITY } from '@trace/domain';
import { CameraView } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchCameraAsync } from 'expo-image-picker';
import { Platform } from 'react-native';

/**
 * Opens the camera and gives the photo shrunk on the phone: the long side at most PHOTO_MAX_SIDE, as JPEG, like
 * Command (#6). Redrawing drops EXIF data. Null when the searcher cancels. The camera permission is asked by the caller.
 */
export async function takeReportPhoto(): Promise<{ uri: string; base64: string } | null> {
  const picked = await launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;
  // Resizing by one side keeps the ratio, so the width of the fitting size is enough.
  const { width } = fitWithin(asset.width, asset.height);
  const resized = await ImageManipulator.manipulate(asset.uri).resize({ width }).renderAsync();
  const saved = await resized.saveAsync({ format: SaveFormat.JPEG, compress: PHOTO_JPEG_QUALITY, base64: true });
  if (!saved.base64) throw new Error('The photo could not be encoded');
  return { uri: saved.uri, base64: saved.base64 };
}

/**
 * False in a browser without a camera, or when the check itself fails; the caller then skips the camera. Only the web
 * can ask (expo-camera has no such check on Android or iOS), so a phone counts as having one: if it does not, taking
 * the photo fails and says so.
 */
export async function isCameraAvailable(): Promise<boolean> {
  if (Platform.OS !== 'web') return true;
  try {
    return await CameraView.isAvailableAsync();
  } catch {
    return false;
  }
}
