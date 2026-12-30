/** Puts `change` between a method of the client and its callers. */
function intercept(client: object, method: string, change: (args: unknown[]) => unknown[]) {
  const original: unknown = Reflect.get(client, method);
  if (typeof original !== 'function') return;
  Reflect.set(client, method, (...args: unknown[]): unknown => Reflect.apply(original, client, change(args)));
}

const asPrepared = ([query, parameters, options]: unknown[]) => [
  query,
  parameters,
  { ...(typeof options === 'object' && options), prepare: true },
];

/** A transaction and a savepoint hand their callback a client of its own, which is prepared too. */
const preparingCallbacks = (args: unknown[]) =>
  args.map((arg) =>
    typeof arg !== 'function'
      ? arg
      : (inner: object): unknown => {
          prepareQueries(inner);
          return Reflect.apply(arg, undefined, [inner]);
        },
  );

/**
 * postgres.js sends an unprepared query with parameters in two round trips (describe it, then run it), and drizzle asks
 * for every query unprepared. A prepared one takes one trip from its second run on a connection, which is what counts
 * when the database is an ocean away.
 */
export function prepareQueries(client: object): void {
  intercept(client, 'unsafe', asPrepared);
  intercept(client, 'begin', preparingCallbacks);
  intercept(client, 'savepoint', preparingCallbacks);
}
