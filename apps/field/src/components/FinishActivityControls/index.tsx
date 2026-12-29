import type { LngLat } from '@trace/geo';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '@trace/design';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { FinishActivityConfirm } from './FinishActivityConfirm';

export interface FinishActivityControlsProps {
  /** The mission's Rally Point; null while the mission is not loaded, which only drops the distance warning. */
  rallyPoint: LngLat | null;
  /** Finishes the activity (UC-F15). Without it the confirmation button stays disabled. */
  onFinish?: () => void;
  /** The finish is on its way to the server: no second tap. */
  pending: boolean;
  /** Why the last finish failed, in Hebrew; the searcher can press again. */
  error: string | null;
  /** `dangerOutline` where it is set apart as leaving, such as under "עוד". */
  variant?: 'secondary' | 'dangerOutline';
  /** Where "חזרה למסע" leads when the button is not on the mission screen. */
  onBackToMission?: () => void;
}

/**
 * "סיימתי פעילות…" (UC-F15, Fm16): a tap first asks to confirm and says what finishing means. Being far from the Rally
 * Point only warns (decision 30).
 */
export function FinishActivityControls({
  rallyPoint,
  onFinish,
  pending,
  error,
  variant = 'secondary',
  onBackToMission,
}: FinishActivityControlsProps) {
  const { color } = useTheme().theme;
  const [confirming, setConfirming] = useState(false);
  return (
    <View style={styles.controls}>
      {confirming ? (
        <FinishActivityConfirm
          rallyPoint={rallyPoint}
          onConfirm={onFinish}
          onCancel={() => setConfirming(false)}
          onBackToMission={onBackToMission}
          pending={pending}
          error={error}
        />
      ) : (
        <Button
          label="סיימתי פעילות…"
          variant={variant}
          icon="leave"
          size="xl"
          block
          onPress={() => setConfirming(true)}
        />
      )}
      {error && !confirming ? (
        <Text accessibilityRole="alert" style={[typography.fieldMeta, styles.center, { color: color.dangerInk }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { gap: spacing.space4 },
  center: { textAlign: 'center' },
});
