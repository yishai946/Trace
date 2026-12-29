import { useState } from 'react';
import { ReportDraft, type ReportFormProps } from './ReportDraft';

export type { ReportFormProps } from './ReportDraft';

/** A new field report (UC-F09). "דיווח נוסף" after one was sent starts an empty draft with a fresh position. */
export function ReportForm(props: ReportFormProps) {
  const [round, setRound] = useState(0);
  return <ReportDraft key={round} {...props} onAnother={() => setRound((n) => n + 1)} />;
}
