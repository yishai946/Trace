/*
 * The best one-to-one matching of rows to columns (the Hungarian method), so a group is placed together and not one
 * person after another. Deterministic: the same values give the same matching.
 */

interface Work {
  /** Cost to be made smallest, rows by columns, with at least as many columns as rows. */
  cost: readonly (readonly number[])[];
  columns: number;
  /** Potentials of rows and columns, 1-based. */
  u: number[];
  v: number[];
  /** The row matched to each column; 0 while free. */
  rowOf: number[];
  way: number[];
}

const at = (list: readonly number[], index: number) => list[index] ?? 0;

/** One step of the search for a free column from `column`: the next column to visit and how far the potentials move. */
function relax(work: Work, column: number, slack: number[], used: boolean[]) {
  const row = at(work.rowOf, column);
  let delta = Infinity;
  let next = 0;
  for (let j = 1; j <= work.columns; j += 1) {
    if (used[j]) continue;
    const reduced = at(work.cost[row - 1] ?? [], j - 1) - at(work.u, row) - at(work.v, j);
    if (reduced < at(slack, j)) {
      slack[j] = reduced;
      work.way[j] = column;
    }
    if (at(slack, j) < delta) {
      delta = at(slack, j);
      next = j;
    }
  }
  return { delta, next };
}

/** Matches one more row, moving earlier rows along an augmenting path when that is better. */
function addRow(work: Work, row: number) {
  work.rowOf[0] = row;
  let column = 0;
  const slack = new Array<number>(work.columns + 1).fill(Infinity);
  const used = new Array<boolean>(work.columns + 1).fill(false);
  do {
    used[column] = true;
    const { delta, next } = relax(work, column, slack, used);
    for (let j = 0; j <= work.columns; j += 1) {
      if (used[j]) {
        const owner = at(work.rowOf, j);
        work.u[owner] = at(work.u, owner) + delta;
        work.v[j] = at(work.v, j) - delta;
      } else slack[j] = at(slack, j) - delta;
    }
    column = next;
  } while (at(work.rowOf, column) !== 0);
  while (column !== 0) {
    const previous = at(work.way, column);
    work.rowOf[column] = at(work.rowOf, previous);
    column = previous;
  }
}

/**
 * The column of each row, so that the sum of the values is the largest; -1 for a row left without one. A value of null
 * is a pair that is not allowed, and no row is given a pair worth nothing or less.
 */
export function bestMatching(values: readonly (readonly (number | null)[])[]): number[] {
  const rows = values.length;
  if (rows === 0) return [];
  const real = values[0]?.length ?? 0;
  // One spare column per row, worth nothing: a row can always be left out.
  const columns = real + rows;
  const cost = values.map((row) =>
    Array.from({ length: columns }, (_, j) => {
      const value = j < real ? row[j] : 0;
      return value === null || value === undefined ? Number.MAX_SAFE_INTEGER / 1024 : -value;
    }),
  );
  const zeros = (length: number) => new Array<number>(length).fill(0);
  const work: Work = {
    cost,
    columns,
    u: zeros(rows + 1),
    v: zeros(columns + 1),
    rowOf: zeros(columns + 1),
    way: zeros(columns + 1),
  };
  for (let row = 1; row <= rows; row += 1) addRow(work, row);
  const result = new Array<number>(rows).fill(-1);
  for (let j = 1; j <= real; j += 1) {
    const row = at(work.rowOf, j);
    if (row > 0 && (values[row - 1]?.[j - 1] ?? 0) > 0) result[row - 1] = j - 1;
  }
  return result;
}
