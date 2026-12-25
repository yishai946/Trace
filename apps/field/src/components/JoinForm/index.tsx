import { radius, size, spacing, stroke, typography } from '@trace/design';
import { isJoinCode, isMissionEnded, joinCodeFromLink } from '@trace/domain';
import type { JoinPreview } from '@trace/schemas';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiRequestError } from '../../api';
import { ltr } from '../../i18n/rtl';
import { useJoinMission, useJoinPreview } from '../../mission/queries';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme';
import { pendingTokens } from '../../theme/pending';
import { Badge, type BadgeTone } from '../Badge';
import { Button } from '../Button';
import { FieldError } from '../FieldError';
import { JoinHint } from './JoinHint';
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
const NETWORK = 'אין חיבור לשרת. יש לבדוק את החיבור ולנסות שוב.';
const UNKNOWN_CODE = 'לא נמצא מסע עם הקוד הזה. יש לבדוק את הקוד ולנסות שוב.';
const TOO_MANY = 'יותר מדי קודים שגויים. יש להמתין דקה ולנסות שוב.';

function previewErrorMessage(error: unknown): string {
  const code = error instanceof ApiRequestError ? error.code : null;
  if (code === 'NETWORK_ERROR') return NETWORK;
  if (code === 'NOT_FOUND') return UNKNOWN_CODE;
  if (code === 'TOO_MANY_JOIN_ATTEMPTS') return TOO_MANY;
  return 'לא ניתן לבדוק את הקוד. אפשר לנסות שוב.';
}

function joinErrorMessage(error: unknown): string {
  const code = error instanceof ApiRequestError ? error.code : null;
  if (code === 'NETWORK_ERROR') return NETWORK;
  if (code === 'NOT_FOUND') return UNKNOWN_CODE;
  if (code === 'TOO_MANY_JOIN_ATTEMPTS') return TOO_MANY;
  if (code === 'MISSION_NOT_ACTIVE') return 'המסע אינו פעיל כרגע, ואי אפשר להצטרף אליו.';
  if (code === 'MISSION_FULL') return 'המסע מלא. יש לפנות למנהל המסע.';
  return 'ההצטרפות נכשלה. אפשר לנסות שוב.';
}

function statusBadge(status: JoinPreview['status']): { label: string; tone: BadgeTone } {
  if (status === 'active') return { label: 'פעיל', tone: 'ok' };
  if (isMissionEnded(status)) return { label: 'הסתיים', tone: 'neutral' };
  return { label: 'מושהה', tone: 'warn' };
}

export interface JoinFormProps {
  /** The searcher is in the mission: a new participation, or the one they already had. */
  onJoined: () => void;
  onOpenMyMissions: () => void;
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
export function JoinForm({ onJoined, onOpenMyMissions, scanning = true }: JoinFormProps) {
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
      action={<Button label="המסעות שלי" variant="ghost" onPress={onOpenMyMissions} />}
      footer={
        <>
          <JoinHint show={!mission && !join.isPending} checking={!!complete && preview.isPending} />
          <Button
            label="אשר והצטרף"
            variant="primary"
            size="lg"
            block
            disabled={!mission || join.isPending}
            onPress={() => complete && join.mutate(complete, { onSuccess: onJoined })}
          />
        </>
      }
    >
      {scanning ? <QrScanner onScan={scanned} /> : null}
      <View style={styles.or}>
        <View style={[styles.rule, { backgroundColor: color.borderSubtle }]} />
        <Text style={[typography.meta, { color: color.inkMuted }]}>או</Text>
        <View style={[styles.rule, { backgroundColor: color.borderSubtle }]} />
      </View>
      <View style={styles.field}>
        <Text importantForAccessibility="no" aria-hidden style={[typography.meta, { color: color.inkMuted }]}>
          קוד הצטרפות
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
            styles.code,
            {
              color: color.ink,
              backgroundColor: color.surfaceSunken,
              borderColor: error ? color.warning : color.borderField,
            },
          ]}
        />
        <Text style={[typography.caption, { color: color.inkMuted }]}>קישור הצטרפות פותח מסך זה עם הקוד ממולא</Text>
      </View>
      {error ? <FieldError message={error} /> : null}
      {complete && preview.isPending ? (
        <ActivityIndicator color={color.inkMuted} accessibilityLabel="בודק את הקוד" />
      ) : null}
      {mission ? (
        <View
          accessibilityLabel="אישור הצטרפות"
          style={[styles.card, { backgroundColor: color.surfaceSunken, borderColor: color.borderStrong }]}
        >
          <Text style={[typography.meta, { color: color.inkMuted }]}>אישור הצטרפות</Text>
          <Text style={[typography.title, { color: color.ink }]}>{mission.name}</Text>
          {mission.missingPerson.name ? (
            <Text style={[typography.body, { color: color.inkSecondary }]}>
              {`נעדר: ${mission.missingPerson.name}`}
              {mission.missingPerson.age === null ? '' : `, ${ltr(mission.missingPerson.age)}`}
            </Text>
          ) : null}
          <Badge dot {...statusBadge(mission.status)} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  or: { flexDirection: 'row', alignItems: 'center', gap: spacing.space5 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  field: { gap: spacing.space2 },
  input: {
    minHeight: size.controlHLg,
    paddingHorizontal: spacing.space5,
    borderWidth: 1,
    borderRadius: radius.radiusMd,
  },
  code: {
    fontFamily: typography.bodyStrong.fontFamily,
    fontWeight: typography.callsign.fontWeight,
    fontSize: typography.code.fontSize,
    letterSpacing: pendingTokens.joinCodeSpacing,
    textAlign: 'center',
    writingDirection: 'ltr',
  },
  card: {
    gap: spacing.space2,
    padding: spacing.space6,
    borderWidth: stroke.strokeStrong,
    borderRadius: radius.radiusLg,
  },
});
