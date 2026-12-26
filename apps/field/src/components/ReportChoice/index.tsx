import { radius, spacing, stroke, typography } from '@trace/design';
import { useRouter } from 'expo-router';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Icon, type IconName } from '../Icon';

const choices: { label: string; text: string; icon: IconName; href: typeof routes.report | typeof routes.sighting }[] =
  [
    {
      label: 'דיווח שטח',
      text: 'עקבות, חפץ, מכשול או סכנה שמצאת בשטח, או שמצאת את הנעדר.',
      icon: 'reports',
      href: routes.report,
    },
    {
      label: 'תצפית בנעדר',
      text: 'ראית את הנעדר, או שמישהו ראה אותו. מופיע במפה של המנהל.',
      icon: 'sighting',
      href: routes.sighting,
    },
  ];

/** "דווח על ממצא": two cards that say what each report is for, then the form of the one picked (decision 15, UC-F09/F10). */
export function ReportChoice({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { color } = useTheme().theme;
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} accessibilityViewIsModal>
      <SafeAreaView style={[styles.fill, { backgroundColor: color.surface }]}>
        <View accessibilityRole="alert" style={styles.stack}>
          <Text accessibilityRole="header" style={[typography.title, { color: color.ink }]}>
            על מה לדווח?
          </Text>
          {choices.map((choice) => (
            <Pressable
              key={choice.href}
              accessibilityRole="button"
              accessibilityLabel={`${choice.label}. ${choice.text}`}
              onPress={() => {
                onClose();
                openScreen(router, choice.href);
              }}
              style={({ pressed }) => [
                styles.card,
                { borderColor: color.borderStrong, backgroundColor: pressed ? color.surfaceRaised : color.surface },
              ]}
            >
              <Icon name={choice.icon} color={color.ink} large />
              <View style={styles.text}>
                <Text style={[typography.bodyStrong, { color: color.ink }]}>{choice.label}</Text>
                <Text style={[typography.meta, { color: color.inkSecondary }]}>{choice.text}</Text>
              </View>
            </Pressable>
          ))}
          <Button label="ביטול" size="lg" block onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'center', padding: spacing.space6 },
  stack: { gap: spacing.space4 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space5,
    padding: spacing.space5,
    borderWidth: stroke.strokeStrong,
    borderRadius: radius.radiusMd,
  },
  text: { flex: 1, gap: spacing.space2 },
});
