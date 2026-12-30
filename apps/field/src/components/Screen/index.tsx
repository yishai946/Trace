import { size, spacing } from '@trace/design';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { useTheme } from '../../theme';
import { ActiveSosBar } from '../ActiveSosBar';
import { PhoneColumn } from '../PhoneColumn';
import { SosButton } from '../SosButton';
import { ScreenTitle } from './ScreenTitle';

export interface ScreenProps {
  /** Shown in the top bar and announced as the screen's heading. */
  title: string;
  /** A second line under the title, such as the polygon's name. */
  subtitle?: string;
  /** Before the title, at the start of the bar (e.g. "ביטול" on a new report, Fm08). */
  leading?: ReactNode;
  /** After the title, at the end of the bar (e.g. "המסעות שלי" on the join screen, Fm02). */
  action?: ReactNode;
  children: ReactNode;
  /** Pinned under the content, e.g. the screen's main action. */
  footer?: ReactNode;
  /** A mission screen above the tab bar, which already keeps clear of the home indicator. It has the SOS circle. */
  tabbed?: boolean;
  /** False for a screen whose content fills the space itself, such as a map, instead of scrolling (Fm10 map view). */
  scroll?: boolean;
  /** False on the SOS screen itself, where the circle that opens it has nothing to open. */
  sos?: boolean;
  /** Closes the dialog this screen is in, before the bar about the searcher's SOS opens the SOS screen. */
  onOpenSos?: () => void;
  /** A report form over the tabs: it says that the searcher's own SOS is active, too. */
  form?: boolean;
}

/**
 * A full Field screen on `surface` with the mobile top bar (wireframe `.tcx-mbar`), clear of the notch and the home
 * indicator. Right to left comes from the app: forced RTL on Android and iOS (expo-localization), `dir="rtl"` on
 * the web document.
 */
export function Screen({
  title,
  subtitle,
  leading,
  action,
  children,
  footer,
  tabbed = false,
  scroll = true,
  sos = true,
  onOpenSos,
  form = false,
}: ScreenProps) {
  const { color } = useTheme().theme;
  const insets = useSafeAreaInsets();
  const undeliveredSos = useUndeliveredSos((s) => s.failure !== null);
  const bottom = tabbed ? 0 : insets.bottom;

  return (
    <PhoneColumn>
      <SafeAreaView testID="screen" edges={['top']} style={[styles.screen, { backgroundColor: color.surface }]}>
        <View style={[styles.bar, { borderBottomColor: color.border }]}>
          {leading}
          <ScreenTitle title={title} subtitle={subtitle} />
          {/* A box of its own: a badge aligns itself to the top of a row, and would float above the title. */}
          {action ? <View>{action}</View> : null}
          {tabbed && sos ? <SosButton /> : null}
        </View>
        {/* A screen over the tabs hides the bar above them, so it says the SOS state itself (#1209, #1242). */}
        {!tabbed && (form || undeliveredSos) ? <ActiveSosBar onOpen={onOpenSos} /> : null}
        {/* The keyboard lifts the content and the pinned footer, so neither is hidden behind it (Android included). */}
        {/* A direct child of the screen: it measures its own place in its parent to know how far to lift. */}
        <KeyboardAvoidingView behavior="padding" style={styles.fill}>
          {/* Without a footer the content ends above the home indicator, so nothing scrolls under the gesture bar. */}
          <View testID="screen-body" style={[styles.fill, !footer && { paddingBottom: bottom }]}>
            {scroll ? (
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
                {children}
              </ScrollView>
            ) : (
              <View style={styles.fill}>{children}</View>
            )}
          </View>
          {footer ? (
            <View
              testID="screen-footer"
              style={[styles.footer, { borderTopColor: color.border, paddingBottom: spacing.space6 + bottom }]}
            >
              {footer}
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PhoneColumn>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { flex: 1 },
  bar: {
    minHeight: size.controlHXxl,
    paddingVertical: spacing.space4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space4,
    paddingHorizontal: spacing.space6,
    borderBottomWidth: 1,
  },
  content: { gap: spacing.space6, padding: spacing.space7 },
  footer: { gap: spacing.space4, padding: spacing.space6, borderTopWidth: 1 },
});
