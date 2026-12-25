import { useState } from 'react';
import { Button } from '../../Button';
import { ReportChoice } from '../../ReportChoice';

interface SheetActionsProps {
  /** The searcher's task: a finding can be reported only while searching or paused (the approved home screen). */
  taskStatus: string | null;
  /** The commander paused the mission: the searcher stays out, but may still report what they find. */
  missionPaused: boolean;
}

/** Whether there is something to report: while searching, in a pause of their own, or in the commander's pause. */
export function canReportFinding(taskStatus: string | null, missionPaused: boolean): boolean {
  return taskStatus === 'searching' || taskStatus === 'paused' || (missionPaused && taskStatus !== 'finished');
}

/** "דווח על ממצא", the one reporting action at the foot of the sheet: it asks what to report, then opens the form. */
export function SheetActions({ taskStatus, missionPaused }: SheetActionsProps) {
  const [choosing, setChoosing] = useState(false);
  if (!canReportFinding(taskStatus, missionPaused)) return null;
  return (
    <>
      <Button
        label="דווח על ממצא"
        // The one primary action while searching; in a pause "המשך חיפוש" is.
        variant={taskStatus === 'searching' ? 'primary' : 'secondary'}
        size="lg"
        block
        icon="plus"
        onPress={() => setChoosing(true)}
      />
      {choosing ? <ReportChoice onClose={() => setChoosing(false)} /> : null}
    </>
  );
}
