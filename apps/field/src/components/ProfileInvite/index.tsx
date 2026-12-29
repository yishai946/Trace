import { size, spacing, typography } from '@trace/design';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { useProfileInvite } from '../../profile/useProfileInvite';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Icon } from '../Icon';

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
    <View accessibilityLabel="הזמנה למלא פרופיל" style={styles.row}>
      <Text style={[typography.body, styles.text, { color: color.ink }]}>ספר על עצמך כדי שישבצו אותך נכון</Text>
      <Button label="מילוי פרופיל" size="sm" onPress={() => openScreen(router, routes.profile)} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="לא עכשיו"
        onPress={() => void dismiss()}
        style={styles.close}
      >
        <Icon name="close" color={color.inkMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.space3 },
  text: { flex: 1 },
  close: { width: size.touchTarget, height: size.touchTarget, alignItems: 'center', justifyContent: 'center' },
});
