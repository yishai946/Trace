import { radius, spacing, typography } from '@trace/design';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { useProfileInvite } from '../../profile/useProfileInvite';
import { useTheme } from '../../theme';
import { Button } from '../Button';

/**
 * The small invitation after joining (UC-F18 step 2): tell about yourself so the commander assigns you well. It adds
 * no step to joining, shows only while the profile is empty, and once closed it does not come back.
 */
export function ProfileInvite() {
  const router = useRouter();
  const { color } = useTheme().theme;
  const { visible, dismiss } = useProfileInvite();
  if (!visible) return null;
  return (
    <View
      accessibilityLabel="הזמנה למלא פרופיל"
      style={[styles.card, { backgroundColor: color.surfaceSunken, borderColor: color.border }]}
    >
      <Text style={[typography.body, styles.text, { color: color.ink }]}>ספר על עצמך כדי שישבצו אותך נכון</Text>
      <View style={styles.buttons}>
        <Button label="מילוי פרופיל" variant="primary" onPress={() => openScreen(router, routes.profile)} />
        <Button label="לא עכשיו" variant="ghost" onPress={() => void dismiss()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.space4, padding: spacing.space6, borderWidth: 1, borderRadius: radius.radiusLg },
  text: { flexShrink: 1 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.space4 },
});
