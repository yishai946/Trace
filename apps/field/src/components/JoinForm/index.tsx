import { radius, size, spacing, typography } from '@trace/design';
import { isJoinCode, joinCodeFromLink } from '@trace/domain';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { useJoinMission, useJoinPreview } from '../../mission/queries';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme';
import { pendingTokens } from '../../theme/pending';
import { Button } from '../Button';
import { FieldError } from '../FieldError';
import { joinErrorMessage, previewErrorMessage } from './joinMessages';
import { MissionCard } from './MissionCard';
import { QrScanner } from '../QrScanner';
import { Screen } from '../Screen';

/** What the searcher typed, as a join code in the making: `k74q2` becomes `K7-4Q2`. A pasted join link gives its code. */
export function toJoinCode(text: string): string {
  const fromLink = text.includes('/') ? joinCodeFromLink(text) : null;
  if (fromLink) return fromLink;
  const chars = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return chars.length > 2 ? `${chars.slice(0, 2)}-${chars.slice(2, 5)}` : chars;
}

/**
 * The text field's value while typing: letters and digits as typed, upper-cased, without inserting the dash. Rewriting
 * the value under the caret moves it on some keyboards ("HMRWU" became "HM-UWR"); the dash is added only for the
 * code that is looked up. A pasted join link gives its code.
 */
export function toTypedCode(text: string): string {
  const fromLink = text.includes('/') ? joinCodeFromLink(text) : null;
  if (fromLink) return fromLink;
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 6);
}

// A Latin keyboard: the code is letters and digits, and the searcher's keyboard is Hebrew.
const CODE_KEYBOARD = Platform.OS === 'ios' ? 'ascii-capable' : 'visible-password';

export interface JoinFormProps {
  /** The searcher is in the mission: a new participation, or the one they already had. */
  onJoined: () => void;
  onOpenMyMissions: () => void;
  onOpenProfile: () => void;
  /** False while another screen covers this one: only one camera preview can run at a time. */
  scanning?: boolean;
}

/** The code on the screen. A join link opened while the screen is already open fills it too (UC-F02). */
function useJoinCode() {
  const linked = useSession((s) => s.pendingJoinCode);
  const opened = useSession((s) => s.joinLinkCount);
  const [code, setCode] = useState(linked ?? '');
  const [seen, setSeen] = useState(opened);
  if (opened !== seen) {
    setSeen(opened);
    if (linked) setCode(linked);
  }
  return [code, setCode, opened] as const;
}

/** What is wrong, in words: the join that failed, else the preview of the code that was entered in full. */
function shownError(
  join: ReturnType<typeof useJoinMission>,
  preview: ReturnType<typeof useJoinPreview>,
  complete: string | null,
): string | null {
  if (join.isError) return joinErrorMessage(join.error);
  return complete && preview.isError ? previewErrorMessage(preview.error) : null;
}

/**
 * Fm02: join a mission by scanning its QR, opening its link or typing its code (UC-F02, decision 6). All three end in
 * the same code; the mission behind it is shown before the searcher confirms.
 */
export function JoinForm({ onJoined, onOpenMyMissions, onOpenProfile, scanning = true }: JoinFormProps) {
  const { color } = useTheme().theme;
  const [code, setCode, linkCount] = useJoinCode();
  const formatted = toJoinCode(code);
  const complete = isJoinCode(formatted) ? formatted : null;
  const preview = useJoinPreview(complete);
  const join = useJoinMission();
  // What the last try said is not about the code a new link brings.
  const resetJoin = join.reset;
  useEffect(() => resetJoin(), [linkCount, resetJoin]);

  const change = (text: string) => {
    join.reset();
    const next = toTypedCode(text);
    setCode(next);
    // A full code shows the mission to confirm, which the keyboard would cover.
    if (isJoinCode(toJoinCode(next))) Keyboard.dismiss();
  };
  const scanned = (text: string) => {
    const found = joinCodeFromLink(text);
    if (found && found !== formatted) change(found);
  };
  const mission = complete ? preview.data : undefined;
  const error = shownError(join, preview, complete);

  return (
    <Screen
      title="הצטרפות למסע"
      subtitle="סורקים או מקלידים קוד"
      footer={
        <View style={styles.links}>
          <View style={styles.link}>
            <Button label="המסעות שלי" icon="history" block onPress={onOpenMyMissions} />
          </View>
          <View style={styles.link}>
            <Button label="הפרופיל שלי" icon="person" block onPress={onOpenProfile} />
          </View>
        </View>
      }
    >
      {scanning ? <QrScanner onScan={scanned} autoAsk={!code} /> : null}
      <View style={styles.field}>
        <Text importantForAccessibility="no" aria-hidden style={[typography.fieldBodyStrong, { color: color.ink }]}>
          או קוד הצטרפות
        </Text>
        <TextInput
          accessibilityLabel="קוד הצטרפות"
          aria-invalid={!!error}
          value={code}
          onChangeText={change}
          autoCapitalize="characters"
          keyboardType={CODE_KEYBOARD}
          autoCorrect={false}
          autoComplete="off"
          maxLength={64}
          placeholder={ltr('K7-4Q2')}
          placeholderTextColor={color.inkMuted}
          style={[
            styles.input,
            typography.fieldHeading,
            styles.code,
            {
              color: color.ink,
              backgroundColor: color.surfaceSunken,
              borderColor: error ? color.warning : color.borderField,
            },
          ]}
        />
      </View>
      {error ? <FieldError message={error} /> : null}
      {complete && preview.isPending ? (
        <ActivityIndicator color={color.inkMuted} accessibilityLabel="בודק את הקוד" />
      ) : null}
      {mission && complete ? (
        <MissionCard
          mission={mission}
          busy={join.isPending}
          onJoin={() => join.mutate(complete, { onSuccess: onJoined })}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.space2 },
  input: {
    minHeight: size.controlHXl,
    paddingHorizontal: spacing.space5,
    borderWidth: 1,
    borderRadius: radius.radiusMd,
  },
  code: { letterSpacing: pendingTokens.joinCodeSpacing, textAlign: 'center', writingDirection: 'ltr' },
  links: { flexDirection: 'row', gap: spacing.space4 },
  link: { flex: 1 },
});
