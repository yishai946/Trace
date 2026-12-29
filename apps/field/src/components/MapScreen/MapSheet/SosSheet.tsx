import { typography } from '@trace/design';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { LOCATED_WAITING } from '../../../mission/mapWarning';
import { usePendingReports } from '../../../reports/usePendingReports';
import { useSession } from '../../../state/session';
import { useTheme } from '../../../theme';
import { Button } from '../../Button';
import { Notice } from '../../Notice';
import { SosCalls } from '../../SosCalls';
import { SheetFrame } from './SheetFrame';

interface SosSheetProps {
  side: boolean;
  /** What the commander did to the mission meanwhile, which must not wait until the SOS is closed; or null. */
  missionNote: string | null;
  onBackToSearch: () => void;
  /** The commander's change of the assignment, which must be seen now too (UC-F05). */
  children?: ReactNode;
}

/**
 * In place of the search actions while the searcher's SOS is active (#1151): the calls, the commander first. The search
 * actions are one tap away, for a searcher who can go on.
 */
export function SosSheet({ side, missionNote, onBackToSearch, children }: SosSheetProps) {
  const { located } = usePendingReports(useSession((s) => s.missionId));
  const { color } = useTheme().theme;
  return (
    <SheetFrame side={side} urgent>
      <Text accessibilityRole="header" style={[typography.fieldTitle, { color: color.ink }]}>
        צריך עזרה? התקשר
      </Text>
      {missionNote ? <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>{missionNote}</Text> : null}
      <SosCalls layout="active" />
      {children}
      {/* The commander does not know yet that the person was found (UC-F09). */}
      {located ? (
        <Notice icon="alert" tone="warn" live>
          {LOCATED_WAITING}
        </Notice>
      ) : null}
      <Button label="לפעולות החיפוש" variant="ghost" block onPress={onBackToSearch} />
    </SheetFrame>
  );
}
