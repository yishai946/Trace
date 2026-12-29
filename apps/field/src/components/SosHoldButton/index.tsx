import { opacity, size, spacing, stroke, typography } from '@trace/design';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { ltr } from '../../i18n/rtl';
import { SOS_HOLD_MS, useHoldToActivate } from '../../sos/useHoldToActivate';
import { useTheme } from '../../theme';

const HOLD_SECONDS = SOS_HOLD_MS / 1_000;
const ACTIVATE = 'activate';

export interface SosHoldButtonProps {
  sending: boolean;
  /** The last send reached no one, so this hold is another try. */
  retry?: boolean;
  onActivate: () => void;
  /** True from the press until the finger lifts, even after it slid off. The button must stay mounted: see `SosScreen`. */
  onHeldChange?: (held: boolean) => void;
}

/**
 * The round SOS button (Fm12 `.tcx-sosbtn` in its ring). Only holding it for 3 seconds sends the SOS: a tap or an
 * early release does nothing, so a pocket touch cannot raise a false alarm (UC-F13). A screen reader user cannot hold,
 * so the button offers the custom action "הפעל SOS", which they must choose on purpose; a plain double tap does not send.
 */
export function SosHoldButton({ sending, retry = false, onActivate, onHeldChange }: SosHoldButtonProps) {
  const { color } = useTheme().theme;
  const { secondsLeft, progress, start, cancel } = useHoldToActivate({ onComplete: onActivate, disabled: sending });
  const ring = size.sosRing;
  const hint = sending
    ? 'שולח…'
    : secondsLeft === null
      ? retry
        ? 'החזק לניסיון נוסף'
        : `החזק ${ltr(HOLD_SECONDS)} שניות`
      : `המשך להחזיק, ${ltr(secondsLeft)}`;
  const release = () => onHeldChange?.(false);
  const center = ring / 2;
  const radius = (ring - stroke.strokeRing) / 2;
  const length = 2 * Math.PI * radius;
  return (
    <View style={styles.ring}>
      <Svg width={ring} height={ring} viewBox={`0 0 ${ring} ${ring}`} style={styles.svg} aria-hidden>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color.danger}
          strokeOpacity={opacity.opacityDisabled}
          strokeWidth={stroke.strokeRing}
        />
        <Circle
          testID="sos-progress"
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color.danger}
          strokeWidth={stroke.strokeRing}
          strokeDasharray={length}
          strokeDashoffset={length * (1 - progress)}
          rotation={-90}
          origin={`${center}, ${center}`}
        />
      </Svg>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`הפעל SOS, לחיצה ארוכה ${HOLD_SECONDS} שניות`}
        accessibilityHint="לחיצה רגילה לא שולחת. אפשר גם לבחור בפעולה הפעל SOS."
        accessibilityActions={[{ name: ACTIVATE, label: 'הפעל SOS' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === ACTIVATE && !sending) onActivate();
        }}
        accessibilityState={{ busy: sending, disabled: sending }}
        disabled={sending}
        onPressIn={() => {
          onHeldChange?.(true);
          start();
        }}
        onPressOut={() => {
          cancel();
          // A mouse has no touch events. A finger may still be down here (it slid off), so phones wait for the lift.
          if (Platform.OS === 'web') release();
        }}
        onTouchEnd={release}
        onTouchCancel={release}
        // Web only (react-native-web): dragging the mouse off the button cancels the hold. On a phone the press ends
        // by itself once the finger leaves the button's retention area.
        onHoverOut={cancel}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: color.danger,
            opacity: sending ? opacity.opacityDisabled : pressed ? opacity.opacityPressed : 1,
          },
        ]}
      >
        <Text style={[typography.fieldTitle, styles.label, { color: color.onDanger }]}>SOS</Text>
        <Text aria-hidden style={[typography.fieldBodyStrong, styles.hint, { color: color.onDanger }]}>
          {hint}
        </Text>
      </Pressable>
      <Text role="status" accessibilityLiveRegion="polite" style={styles.announce}>
        {secondsLeft === null ? '' : hint}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    width: size.sosRing,
    height: size.sosRing,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  svg: { position: 'absolute' },
  hint: { textAlign: 'center', paddingHorizontal: spacing.space6 },
  announce: { position: 'absolute', opacity: 0, pointerEvents: 'none' },
  button: {
    width: size.sosButton,
    height: size.sosButton,
    borderRadius: size.sosButton / 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.space1,
  },
  label: {
    fontSize: typography.sos.fontSize,
    lineHeight: typography.sos.lineHeight,
    fontWeight: typography.callsign.fontWeight,
  },
});
