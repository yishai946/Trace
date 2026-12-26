import type { ProbabilityBasis } from '@trace/schemas';

/** Where a number comes from: the book, with its page, or "our estimate" (UC-C24). */
export function OriginTag({ origin }: { origin: ProbabilityBasis['terrain']['origin'] }) {
  if (!origin) return <>אין טבלה בספר: הערכה שלנו</>;
  if (origin.kind === 'book') return <>מהספר, עמוד {origin.source.printedPage}</>;
  return <>הערכה שלנו: {origin.reason}</>;
}
