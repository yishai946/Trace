import { size, spacing, stroke, typography } from '@trace/design';
import type { Mission } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { useSearcherProfile } from '../../auth';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Screen } from '../Screen';
import { endedWords } from './endedWords';
import { MissionFact } from './MissionFact';

export interface ActivityEndedProps {
  mission: Mission | undefined;
  /** The commander ended it (UC-C18), rather than the searcher. */
  removed: boolean;
  onJoinAgain: () => void;
  onOpenMyMissions: () => void;
}

/**
 * Fm13: the participation ended. Tracking stopped, what the searcher collected stays in the history, and they may join
 * the mission again while it is active (UC-C18, decisions 70, 82). A removal says so; any other end thanks them and
 * names the mission.
 */
export function ActivityEnded({ mission, removed, onJoinAgain, onOpenMyMissions }: ActivityEndedProps) {
  const { color } = useTheme().theme;
  const firstName = useSearcherProfile().data?.name.trim().split(/\s+/)[0];
  const canJoinAgain = mission?.status === 'active';
  const { title, heading, text, removedFromMission } = endedWords(mission, removed, firstName);
  const align = removedFromMission ? null : styles.center;

  return (
    <Screen
      title={title}
      tabbed
      footer={
        <>
          <Button label="המסעות שלי" variant="primary" size="xl" block onPress={onOpenMyMissions} />
          {canJoinAgain ? <Button label="הצטרף שוב" size="xl" block onPress={onJoinAgain} /> : null}
        </>
      }
    >
      {removedFromMission ? null : (
        <View style={[styles.done, { borderColor: color.success }]}>
          <Icon name="check" color={color.success} size={size.iconXl} />
        </View>
      )}
      <Text accessibilityRole="header" style={[typography.fieldHeading, align, { color: color.ink }]}>
        {heading}
      </Text>
      <Text style={[typography.fieldBody, align, { color: color.inkSecondary }]}>{text}</Text>
      {mission && !removedFromMission ? <MissionFact mission={mission} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  done: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    width: size.controlHTile,
    height: size.controlHTile,
    marginTop: spacing.space7,
    borderWidth: stroke.strokeStrong,
    borderRadius: size.controlHTile / 2,
  },
});
