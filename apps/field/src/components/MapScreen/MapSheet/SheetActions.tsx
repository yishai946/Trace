import type { useSearchPause } from '../../../mission/useSearchPause';
import type { useStartSearch } from '../../../mission/useStartSearch';
import { FinishActivity } from '../../FinishActivity';
import { ReportActions } from './ReportActions';
import { RallyAction } from './RallyAction';
import { SearchActions } from './SearchActions';
import type { SheetPhase } from './sheetState';
import { StartSearch } from './StartSearch';
import type { useStartBlockers } from './StartSearch/useStartBlockers';

interface SheetActionsProps {
  phase: SheetPhase;
  collapsed: boolean;
  start: ReturnType<typeof useStartSearch>;
  startBlockers: ReturnType<typeof useStartBlockers>;
  pause: ReturnType<typeof useSearchPause>;
  onAskFinish: () => void;
}

/**
 * The actions of the phase, with the one main action always first and in the same place. "סיימתי פעילות" (UC-F15) is
 * offered once the search is over.
 */
export function SheetActions({ phase, collapsed, start, startBlockers, pause, onAskFinish }: SheetActionsProps) {
  if (phase === 'ready') return <StartSearch start={start} {...startBlockers} />;
  if (phase === 'searching' || phase === 'paused') {
    return (
      <SearchActions
        paused={phase === 'paused'}
        collapsed={collapsed}
        onPause={pause.pause}
        onResume={pause.resume}
        pending={pause.pending}
        error={pause.error}
        onAskFinish={onAskFinish}
      />
    );
  }
  const paused = phase === 'missionPaused' || phase === 'finishedPaused';
  return (
    <>
      {paused ? <RallyAction /> : null}
      {/* A searcher the pause stopped may still report what they find; one who finished is left with ending the activity. */}
      {collapsed ? null : phase === 'missionPaused' ? <ReportActions /> : <FinishActivity />}
    </>
  );
}
