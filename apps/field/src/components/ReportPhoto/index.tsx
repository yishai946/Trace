import { opacity, radius, size, spacing, stroke, typography } from '@trace/design';
import { useCameraPermissions } from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { AppState, Image, Pressable, Linking, StyleSheet, Text, View } from 'react-native';
import { isCameraAvailable, takeReportPhoto } from '../../reports/photo';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Icon } from '../Icon';

export interface ReportPhotoValue {
  uri: string;
  base64: string;
}

const NO_PERMISSION = 'אין הרשאה למצלמה. אפשר לשלוח בלי תמונה.';
const NO_CAMERA = 'אין מצלמה במכשיר הזה. אפשר לשלוח בלי תמונה.';
const FAILED = 'לא ניתן לצלם. אפשר לשלוח בלי תמונה.';

/**
 * The report's optional photo (UC-F09, decision 76). The camera permission is asked only when the searcher presses to
 * take a photo, and a refusal never blocks the report. The photo is shrunk on the phone as soon as it is taken.
 */
export function ReportPhoto({
  photo,
  onChange,
  disabled = false,
}: {
  photo: ReportPhotoValue | null;
  onChange: (photo: ReportPhotoValue | null) => void;
  disabled?: boolean;
}) {
  const { color } = useTheme().theme;
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [taking, setTaking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const blocked = permission !== null && !permission.granted && !permission.canAskAgain;

  // The searcher may have allowed the camera in the phone settings and come back.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setMessage((current) => (current === NO_PERMISSION ? null : current));
      getPermission().catch(() => {
        // The phone did not answer: the button stays as it was.
      });
    });
    return () => subscription.remove();
  }, [getPermission]);

  async function openSettings() {
    try {
      await Linking.openSettings();
    } catch {
      // No native module (web, Expo Go) or the phone refused to open: the message stays.
    }
  }

  async function take() {
    setMessage(null);
    setTaking(true);
    try {
      if (!(await isCameraAvailable())) {
        setMessage(NO_CAMERA);
        return;
      }
      const allowed = permission?.granted ? permission : await requestPermission();
      if (!allowed.granted) {
        setMessage(NO_PERMISSION);
        return;
      }
      const taken = await takeReportPhoto();
      if (taken) onChange(taken);
    } catch {
      setMessage(FAILED);
    } finally {
      setTaking(false);
    }
  }

  const off = disabled || taking || blocked;

  if (photo) {
    return (
      <View style={styles.attached}>
        <Image
          source={{ uri: photo.uri }}
          accessibilityIgnoresInvertColors
          accessibilityLabel="תצוגה מקדימה של התמונה המצורפת"
          style={[styles.thumb, { borderColor: color.border }]}
        />
        <Text style={[typography.body, styles.text, { color: color.ink }]}>תמונה מצורפת</Text>
        <Button label="הסר" onPress={() => onChange(null)} disabled={disabled} />
      </View>
    );
  }
  return (
    <View style={styles.field}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="צלם תמונה"
        accessibilityState={{ disabled: off }}
        aria-disabled={off}
        disabled={off}
        onPress={() => void take()}
        style={[styles.take, { borderColor: color.borderField, opacity: off ? opacity.opacityDisabled : 1 }]}
      >
        <Icon name="camera" size={size.iconXl} color={color.ink} />
        <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>{taking ? 'מצלם…' : 'צלם תמונה'}</Text>
        <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>רשות</Text>
      </Pressable>
      {blocked || message ? (
        <Text style={[typography.meta, { color: color.inkSecondary }]}>{message ?? NO_PERMISSION}</Text>
      ) : null}
      {blocked ? (
        <Button label="פתח הגדרות" accessibilityLabel="פתח הגדרות עבור המצלמה" onPress={() => void openSettings()} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.space3 },
  attached: { flexDirection: 'row', alignItems: 'center', gap: spacing.space5 },
  thumb: {
    width: size.reportThumbH,
    height: size.reportThumbH,
    borderWidth: 1,
    borderRadius: radius.radiusMd,
  },
  text: { flex: 1 },
  take: {
    minHeight: size.controlHXxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.space5,
    borderWidth: stroke.strokeStrong,
    borderStyle: 'dashed',
    borderRadius: radius.radiusXl,
  },
});
