import type { MissionPolygon, OwnParticipation } from '@trace/schemas';
import type { MissionEnd } from '../../../mission/missionEnd';
import { useSearchPause } from '../../../mission/useSearchPause';
import { useStartSearch } from '../../../mission/useStartSearch';
import { useSosOnMap } from '../../../sos/useSosOnMap';
import { useSession } from '../../../state/session';
import { OfflineDownload } from '../../OfflineDownload';
import { PendingReports } from '../../PendingReports';
import { SheetToggle } from '../SheetToggle';
import { AssignmentNoticeCard } from './AssignmentNoticeCard';
import { FinishQuestion } from './FinishQuestion';
import { SheetActions } from './SheetActions';
import { SheetFrame } from './SheetFrame';
import { SheetHeader } from './SheetHeader';
import { SosSheet } from './SosSheet';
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
 * The sheet under the map (#1144): the state in one word, and the one thing to do next always first, never behind a
 * scroll. It is also the only place that says the mission was paused or ended.
 */
export function MapSheet({ assigned, polygons, missionPaused, missionEnd, side = false }: MapSheetProps) {
  const missionId = useSession((s) => s.missionId);
  const { sos, backToSearch } = useSosOnMap();
  const start = useStartSearch();
  const pause = useSearchPause();
  const startBlockers = useStartBlockers();
  const phase = sheetPhase(assigned.taskStatus, missionPaused, missionEnd);
  const finish = useFinishQuestion(phase === 'searching' || phase === 'paused');
  const sheet = useSheetCollapse(!!(missionEnd || start.error || pause.error));
  const collapsed = sheet.collapsed && !side;
  const canStart = !!startBlockers.blockers?.ready;

  const text = sheetText({ phase, end: missionEnd, participation: assigned, polygons, canStart });
  const assignmentNotice = (
    <AssignmentNoticeCard notice={sheet.notice} polygons={polygons} onDismiss={sheet.dismissNotice} />
  );

  if (sos) {
    const note = missionPaused || missionEnd ? `${text.title}. ${text.detail}` : null;
    return (
      <SosSheet side={side} missionNote={note} onBackToSearch={backToSearch}>
        {assignmentNotice}
      </SosSheet>
    );
  }
  if (finish.asking) {
    return (
      <SheetFrame side={side}>
        <FinishQuestion {...finish.question} />
      </SheetFrame>
    );
  }
  return (
    <SheetFrame
      side={side}
      top={<SheetToggle hidden={side || !!missionEnd} collapsed={collapsed} onToggle={sheet.toggle} />}
    >
      {assignmentNotice}
      <SheetHeader {...text} callsign={assigned.callsign} />
      <SheetActions
        phase={phase}
        collapsed={collapsed}
        start={start}
        startBlockers={startBlockers}
        pause={pause}
        onAskFinish={finish.ask}
      />
      {collapsed ? null : (
        <>
          <OfflineDownload hideWhenReady />
          <PendingReports missionId={missionId} />
        </>
      )}
    </SheetFrame>
  );
}
