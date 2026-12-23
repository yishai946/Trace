import { z } from 'zod';

/** An instant as an ISO 8601 string with a time-zone offset. No OpenAPI id: it stays inline in the document. */
export const IsoDateTime = z.iso.datetime({ offset: true });

/** How far ahead of the server's clock a phone's clock may be before its time counts as the future. */
const CLOCK_SKEW_MS = 60_000;

/** An event happened already: a time later than the server's clock plus a small skew is refused (decided on #162). */
export const NotInTheFuture = (value: string) => Date.parse(value) <= Date.now() + CLOCK_SKEW_MS;
