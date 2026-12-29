import { Button } from '../../Button';
import { ButtonRow } from './ButtonRow';
import { ReportActions } from './ReportActions';
import { SheetError } from './SheetError';

interface SearchActionsProps {
  /** The searcher's own pause (UC-F07): "המשך חיפוש" is the main action, otherwise the two reports are. */
  paused: boolean;
  /** The sheet is shrunk: only the main action stays. */
  collapsed: boolean;
  onPause: () => void;
  onResume: () => void;
  /** A pause or resume is on its way to the server: no second tap. */
  pending: boolean;
  error: string | null;
  /** "סיימתי חיפוש…": asks first (UC-F08). */
  onAskFinish: () => void;
}

/** What a searcher does during a search: report, pause and finish; or, in a pause of their own, go on. */
export function SearchActions({
  paused,
  collapsed,
  onPause,
  onResume,
  pending,
  error,
  onAskFinish,
}: SearchActionsProps) {
  if (paused) {
    return (
      <>
        <Button
          label="המשך חיפוש"
          variant="primary"
          size="xl"
          block
          icon="play"
          disabled={pending}
          onPress={onResume}
        />
        <SheetError text={error} />
        {collapsed ? null : (
          <>
            <ReportActions />
            <Button label="סיימתי חיפוש…" variant="ghost" block onPress={onAskFinish} />
          </>
        )}
      </>
    );
  }
  return (
    <>
      <ReportActions main />
      {collapsed ? null : (
        <ButtonRow>
          <Button label="השהה" block icon="pause" disabled={pending} onPress={onPause} />
          <Button label="סיימתי חיפוש…" block onPress={onAskFinish} />
        </ButtonRow>
      )}
      <SheetError text={error} />
    </>
  );
}
