/** Puts `change` between a method of the client and its callers. */
function intercept(client: object, method: string, change: (args: unknown[]) => unknown[]) {
  const original: unknown = Reflect.get(client, method);
  if (typeof original !== 'function') return;
  Reflect.set(client, method, (...args: unknown[]): unknown => Reflect.apply(original, client, change(args)));
}

/**
 * A statement stays in the database's memory for as long as its connection, one per distinct SQL text. A query with
 * many parameters is a list or a multi-row insert, whose text changes with its length: a hundred sizes of a coverage
 * insert took 96MB on one connection, of a server that has 512MB. Those are left unprepared.
 */
export const MAX_PREPARED_PARAMETERS = 30;

const asPrepared = ([query, parameters, options]: unknown[]) => [
  query,
  parameters,
  {
    ...(typeof options === 'object' && options),
    prepare: !Array.isArray(parameters) || parameters.length <= MAX_PREPARED_PARAMETERS,
  },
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
