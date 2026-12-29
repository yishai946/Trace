import { typography } from '@trace/design';
import { Text } from 'react-native';
import { useTheme } from '../../../theme';
import { Button } from '../../Button';
import { SosCalls } from '../../SosCalls';
import { SheetFrame } from './SheetFrame';

interface SosSheetProps {
  side: boolean;
  /** What the commander did to the mission meanwhile, which must not wait until the SOS is closed; or null. */
  missionNote: string | null;
  onBackToSearch: () => void;
}

/**
 * In place of the search actions while the searcher's SOS is active (#1151): the calls, the commander first. The search
 * actions are one tap away, for a searcher who can go on.
 */
export function SosSheet({ side, missionNote, onBackToSearch }: SosSheetProps) {
  const { color } = useTheme().theme;
  return (
    <SheetFrame side={side} urgent>
      <Text accessibilityRole="header" style={[typography.fieldTitle, { color: color.ink }]}>
        צריך עזרה? התקשר
      </Text>
      {missionNote ? <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>{missionNote}</Text> : null}
      <SosCalls layout="active" />
      <Button label="לפעולות החיפוש" variant="ghost" block onPress={onBackToSearch} />
    </SheetFrame>
  );
}
