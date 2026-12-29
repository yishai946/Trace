import { size, spacing, typography } from '@trace/design';
import { OTP_LENGTH } from '@trace/schemas';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatCountdown } from '../../auth';
import { formatPhone } from '@trace/domain';
import { ltr } from '../../i18n/rtl';
import { useTheme } from '../../theme';
import { AuthLayout } from '../AuthLayout';
import { Button } from '../Button';
import { CodeInput } from '../CodeInput';
import { FieldError } from '../FieldError';

export interface CodeStepProps {
  /** E.164, as sent to the API. */
  phoneNumber: string;
  code: string;
  onCodeChange: (code: string) => void;
  onVerify: (code: string) => void;
  verifyPending: boolean;
  /** The code was right but the profile failed to load: the primary action retries that instead of verifying. */
  profileFailed: boolean;
  onRetryProfile: () => void;
  onResend: () => void;
  resendPending: boolean;
  /** Seconds the server asked to wait before another code; 0 when none. */
  countdown: number;
  onChangeNumber: () => void;
  /** The verify or resend refusal, if any. */
  error: string | null;
  /** A confirmation such as "נשלח קוד חדש". */
  notice: string | null;
}

/** Fm01, step 2: the code from the SMS. A wrong or expired code shows an error and leaves "שליחת קוד חדש" ready. */
export function CodeStep({
  phoneNumber,
  code,
  onCodeChange,
  onVerify,
  verifyPending,
  profileFailed,
  onRetryProfile,
  onResend,
  resendPending,
  countdown,
  onChangeNumber,
  error,
  notice,
}: CodeStepProps) {
  const { color } = useTheme().theme;
  return (
    <AuthLayout
      heading="הקלד את הקוד"
      step={{ number: 2, name: 'אימות' }}
      footer={
        <>
          <Button
            variant="secondary"
            size="lg"
            block
            label={countdown > 0 ? `שליחת קוד חדש בעוד ${ltr(formatCountdown(countdown))}` : 'שליחת קוד חדש'}
            disabled={countdown > 0 || resendPending}
            onPress={onResend}
          />
          <Button
            variant="primary"
            size="xl"
            block
            label={verifyPending ? 'מאמת…' : profileFailed ? 'נסה שוב' : 'אמת והמשך'}
            disabled={verifyPending || (!profileFailed && code.length < OTP_LENGTH)}
            onPress={() => (profileFailed ? onRetryProfile() : onVerify(code))}
          />
        </>
      }
    >
      <View style={styles.sentTo}>
        <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>
          נשלח אל {ltr(formatPhone(phoneNumber))}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="שינוי מספר"
          onPress={onChangeNumber}
          style={styles.change}
        >
          <Text style={[typography.fieldBody, styles.link, { color: color.accent }]}>שינוי</Text>
        </Pressable>
      </View>
      <CodeInput
        value={code}
        onChange={onCodeChange}
        onComplete={(c) => {
          if (!verifyPending) onVerify(c);
        }}
        invalid={!!error}
        autoFocus
        editable={!verifyPending}
      />
      <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>הקוד מאומת אוטומטית בספרה השישית.</Text>
      {error ? (
        <FieldError message={error} />
      ) : notice ? (
        <Text accessibilityLiveRegion="polite" style={[typography.fieldMeta, { color: color.inkSecondary }]}>
          {notice}
        </Text>
      ) : null}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  sentTo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.space3 },
  change: {
    minHeight: size.touchTarget,
    minWidth: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { textDecorationLine: 'underline' },
});
