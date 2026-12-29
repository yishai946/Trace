import type { MissionPolygon, OwnParticipation } from '@trace/schemas';
import type { MissionEnd } from '../../../mission/missionEnd';
import { useSearchPause } from '../../../mission/useSearchPause';
import { useStartSearch } from '../../../mission/useStartSearch';
import { SheetToggle } from '../SheetToggle';
import { AssignmentNoticeCard } from './AssignmentNoticeCard';
import { FinishQuestion } from './FinishQuestion';
import { SheetActions } from './SheetActions';
import { SheetBody } from './SheetBody';
import { SheetFrame } from './SheetFrame';
import { SheetHeader } from './SheetHeader';
import { sheetPhase, sheetText } from './sheetState';
import { useStartBlockers } from './StartSearch/useStartBlockers';
import { useFinishQuestion } from './useFinishQuestion';
import { useSheetCollapse } from './useSheetCollapse';

interface MapSheetProps {
  /** The searcher's participation while a polygon is assigned to them; the sheet is about it. */
  assigned: OwnParticipation;
  polygons: MissionPolygon[];
  /** The commander paused the mission (UC-C15). */
  missionPaused: boolean;
  /** The commander ended the mission: there is nothing left to do but finish the activity. */
  missionEnd: MissionEnd;
  /** Beside the map on a wide screen: the full height, and nothing to shrink. */
  side?: boolean;
}

/**
 * The sheet under the map (#1144): the state in one word, and the one thing to do next always in the same place, never
 * behind a scroll. It is also the only place that says the mission was paused or ended.
 */
export function MapSheet({ assigned, polygons, missionPaused, missionEnd, side = false }: MapSheetProps) {
  const start = useStartSearch();
  const pause = useSearchPause();
  const startBlockers = useStartBlockers();
  const phase = sheetPhase(assigned.taskStatus, missionPaused, missionEnd);
  const finish = useFinishQuestion(phase === 'searching' || phase === 'paused');
  const sheet = useSheetCollapse(!!(missionEnd || start.error || pause.error));
  const collapsed = sheet.collapsed && !side;
  const canStart = !!startBlockers.blockers?.ready;

  if (finish.asking) {
    return (
      <SheetFrame side={side}>
        <FinishQuestion {...finish.question} />
      </SheetFrame>
    );
  }
  return (
    <SheetFrame side={side}>
      <SheetToggle hidden={side} collapsed={collapsed} onToggle={sheet.toggle} />
      <AssignmentNoticeCard notice={sheet.notice} polygons={polygons} onDismiss={sheet.dismissNotice} />
      <SheetHeader
        {...sheetText({ phase, end: missionEnd, participation: assigned, polygons, canStart })}
        callsign={assigned.callsign}
      />
      {collapsed ? null : <SheetBody over={phase === 'finished' || phase === 'missionEnded'} side={side} />}
      <SheetActions
        phase={phase}
        collapsed={collapsed}
        start={start}
        startBlockers={startBlockers}
        pause={pause}
        onAskFinish={finish.ask}
      />
    </SheetFrame>
  );
}
