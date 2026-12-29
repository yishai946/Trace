import { radius, size, spacing, stroke as strokes, typography } from '@trace/design';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { pendingTokens } from '../../theme/pending';
import { Button } from '../Button';
import { Icon } from '../Icon';

const CORNERS = [
  { top: true, start: true },
  { top: true, start: false },
  { top: false, start: true },
  { top: false, start: false },
] as const;

const AIM = 'כוון אל קוד ה־QR של המנהל';

/** Asks for the camera as the screen opens, once, so scanning needs no press first. A refusal is not asked again. */
function useAskOnOpen(autoAsk: boolean, status: string | undefined, ask: () => unknown) {
  const asked = useRef(false);
  useEffect(() => {
    if (!autoAsk || status !== 'undetermined' || asked.current) return;
    asked.current = true;
    void ask();
  }, [autoAsk, status, ask]);
}

export interface QrScannerProps {
  onScan: (text: string) => void;
  /** False when the screen already has a code, so no permission dialog covers it. */
  autoAsk?: boolean;
}

/**
 * The QR frame of the join screen: the camera once the searcher allows it, and the request for it before. Scanning is
 * one of three ways to join, so a refused camera is not an error.
 */
export function QrScanner({ onScan, autoAsk = true }: QrScannerProps) {
  const { color } = useTheme().theme;
  const [permission, requestPermission] = useCameraPermissions();
  // Decided as the screen opens: emptying a filled code later must not raise a dialog mid-typing.
  const [askOnOpen] = useState(autoAsk);
  useAskOnOpen(askOnOpen, permission?.status, requestPermission);

  return (
    <View style={[styles.frame, { backgroundColor: color.surfaceSunken }]}>
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => onScan(data)}
        />
      ) : null}
      {CORNERS.map(({ top, start }) => (
        <View
          key={`${top}-${start}`}
          style={[
            styles.corner,
            { borderColor: color.accent },
            top ? styles.top : styles.bottom,
            start ? styles.start : styles.end,
          ]}
        />
      ))}
      {permission?.granted ? (
        <Text style={[typography.fieldMeta, styles.hint, { color: color.ink, backgroundColor: color.surface }]}>
          {AIM}
        </Text>
      ) : (
        <>
          <Icon name="qr" color={color.inkMuted} size={size.controlHXxl} />
          <Text style={[typography.fieldBody, styles.text, { color: color.inkSecondary }]}>
            {permission && !permission.canAskAgain ? 'אין הרשאה למצלמה. אפשר להזין את הקוד למטה.' : AIM}
          </Text>
          {permission?.canAskAgain ? <Button label="הפעל מצלמה" onPress={() => void requestPermission()} /> : null}
        </>
      )}
    </View>
  );
}

const inset = pendingTokens.scanCornerInset;
const stroke = strokes.strokeRing;

const styles = StyleSheet.create({
  frame: {
    height: size.scanH,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.space4,
    padding: spacing.space7,
    borderRadius: radius.radiusXl,
    overflow: 'hidden',
  },
  text: { textAlign: 'center' },
  hint: {
    position: 'absolute',
    bottom: spacing.space5,
    paddingHorizontal: spacing.space5,
    paddingVertical: spacing.space2,
    borderRadius: radius.radiusMd,
    textAlign: 'center',
    overflow: 'hidden',
  },
  corner: { position: 'absolute', width: size.scanCorner, height: size.scanCorner },
  top: { top: inset, borderTopWidth: stroke },
  bottom: { bottom: inset, borderBottomWidth: stroke },
  start: { start: inset, borderStartWidth: stroke },
  end: { end: inset, borderEndWidth: stroke },
});
