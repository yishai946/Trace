import type { ProbabilityLocated } from '@trace/schemas';
import { percentOf } from '../../map/probability/percent';

/** Where the find stood on the last probability map: the Containment it fell in, and the share of its cell (#599). */
export function OnMap({ found }: { found: ProbabilityLocated }) {
  if (!found.insideMap || found.containment === null || found.probability === null) {
    return (
      <>
        <dt>על מפת ההסתברות</dt>
        <dd>מחוץ לגבולות המפה</dd>
      </>
    );
  }
  return (
    <>
      <dt>אחוזון Containment</dt>
      <dd>{percentOf(found.containment)}</dd>
      <dt>הסתברות התא</dt>
      <dd>{percentOf(found.probability)}</dd>
    </>
  );
}
