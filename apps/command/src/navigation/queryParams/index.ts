import { currentUrl, navigate, useSearch } from '../location';

/**
 * A filter, sort or selection kept in the address. Writing replaces the history entry, and the value that means
 * "nothing chosen" is left out of the address. Never keep a person's name or other details about people here: the
 * address is kept in the browser's history and is copied into links.
 */
export function setQueryParam(name: string, value: string | null): void {
  const url = currentUrl();
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  navigate(`${url.pathname}${url.search}`, { replace: true });
}

/** Free text, or any value the caller parses itself (a range as `10-80`). Null when it is not in the address. */
export function useQueryParam(name: string): [string | null, (value: string | null) => void] {
  const search = useSearch();
  return [new URLSearchParams(search).get(name), (value) => setQueryParam(name, value)];
}

/** One of a fixed set, `fallback` when the address holds none of them. */
export function useChoiceParam<T extends string>(
  name: string,
  choices: readonly T[],
  fallback: T,
): [T, (value: T) => void] {
  const [raw, setRaw] = useQueryParam(name);
  return [choices.find((choice) => choice === raw) ?? fallback, (value) => setRaw(value === fallback ? null : value)];
}

/** A `YYYY-MM-DD` day, or empty. */
export function useDateParam(name: string): [string, (day: string) => void] {
  const [raw, setRaw] = useQueryParam(name);
  return [raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) ? raw : '', setRaw];
}
