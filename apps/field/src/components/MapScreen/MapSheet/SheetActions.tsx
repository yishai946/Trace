import type { useSearchPause } from '../../../mission/useSearchPause';
import type { useStartSearch } from '../../../mission/useStartSearch';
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
 * The actions of the phase, outside anything that scrolls, with the one main action always first and in the same place.
 * Finishing the activity is not here: it is in the sheet's body, once the search is over.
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
  if (phase === 'missionPaused') {
    return (
      <>
        <RallyAction />
        {/* The searcher stays out, but may still report what they find. */}
        {collapsed ? null : <ReportActions />}
      </>
    );
  }
  return null;
}
