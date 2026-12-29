import { spacing, typography } from '@trace/design';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ltr } from '../../i18n/rtl';
import { useTheme } from '../../theme';
import { PhoneColumn } from '../PhoneColumn';
import { ProgressBar, type AuthStep } from './ProgressBar';

export interface AuthLayoutProps {
  /** The one question the screen asks. */
  heading: string;
  /** The line under the question. A screen with an action in that line passes it as the first child instead. */
  lead?: string;
  /** The step of the sign-in; left out after it, such as the name on first sign-in. */
  step?: AuthStep;
  /** The field. */
  children: ReactNode;
  /** The actions at the bottom: one primary button. */
  footer: ReactNode;
}

/** The frame of the sign-in screens: app name and progress, a large question, one field, the action at the bottom. */
export function AuthLayout({ heading, lead, step, children, footer }: AuthLayoutProps) {
  const { color } = useTheme().theme;
  return (
    <PhoneColumn>
      <SafeAreaView
        testID="auth-layout"
        edges={['top', 'bottom']}
        style={[styles.fill, { backgroundColor: color.surface }]}
      >
        <KeyboardAvoidingView style={styles.fill} behavior="padding">
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.brand}>
              <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>{ltr('TRACE Field')}</Text>
              <ProgressBar step={step} />
            </View>
            <Text accessibilityRole="header" style={[typography.fieldHeading, { color: color.ink }]}>
              {heading}
            </Text>
            {lead ? <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>{lead}</Text> : null}
            {children}
            <View style={styles.spacer} />
            <View style={styles.footer}>{footer}</View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PhoneColumn>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: spacing.space7, padding: spacing.space7 + spacing.space3 },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  spacer: { flex: 1 },
  footer: { gap: spacing.space4 },
});
