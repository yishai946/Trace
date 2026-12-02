import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { createDb } from '../../db';
import { loadEnv } from '../../env';
import { assertLocal } from './simulate.guard';
import { flush, newState, SCENARIOS, tick, type State } from './simulate.scenario';
import { signIn, type SimulatedSearcher } from './simulate.searcher';

// Fake searchers that call the API as Field does, so Command can be tested live. Local, or a test deployment with --api and --code.
// pnpm simulate --join 39-SVG [--api <test deployment> --code <test code>] [--count 4] [--ticks 60] [--interval 5] [--scenario outside]
// The first searcher plays the scenario; the others walk their polygon. Assign them in Command.

const { values } = parseArgs({
  options: {
    join: { type: 'string' },
    count: { type: 'string', default: '4' },
    ticks: { type: 'string', default: '60' },
    interval: { type: 'string', default: '5' },
    scenario: { type: 'string', default: 'walk' },
    api: { type: 'string' },
    code: { type: 'string' },
  },
});
const scenario = SCENARIOS.find((s) => s === values.scenario);
const [count, ticks, interval] = [values.count, values.ticks, values.interval].map(Number);
const positive = (n: number | undefined): n is number => n !== undefined && Number.isInteger(n) && n > 0;
if (!values.join || !scenario || !positive(count) || !positive(ticks) || !positive(interval)) {
  console.error(`Usage: pnpm simulate --join <code> [--count 4] [--ticks 60] [--interval 5] [--scenario ${SCENARIOS}]`);
  process.exit(1);
}

// A remote API is only for a test deployment: named by --api and signed into with --code, the fixed code of its test phones.
// Without --code it is this machine's API, and the sign-in code is read from the local database.
const remote = values.code !== undefined;
if (remote && !values.api) throw new Error('--code is for a remote API: give its address with --api');
const api = values.api ?? 'http://localhost:3001';
const local = remote ? undefined : localDb();
const codeSource = values.code ?? local?.db;
if (!codeSource) throw new Error('No way to sign in the simulated searchers');

function localDb() {
  const env = loadEnv();
  if (env.NODE_ENV === 'production') throw new Error('simulate never runs in production');
  assertLocal(env.DATABASE_URL, 'DATABASE_URL');
  assertLocal(api, '--api');
  return createDb(env.DATABASE_URL);
}

/** A refusal (a paused mission, a finished activity) is a result to look at, not a reason to stop the others. */
const logFailure = (error: unknown) => console.warn(error instanceof Error ? error.message : error);

try {
  const searchers: { searcher: SimulatedSearcher; state: State }[] = [];
  // One after another: sign-in reads the newest code of each phone.
  for (let i = 0; i < count; i++) {
    const number = String(i + 1).padStart(2, '0');
    const searcher = await signIn(codeSource, api, `+9725099900${number}`, `מדומה ${number}`);
    await searcher.join(values.join);
    searchers.push({ searcher, state: newState() });
    console.info(`${searcher.name} joined`);
  }
  // Ctrl+C ends the walk early but still sends what was kept offline.
  const stop = new AbortController();
  process.once('SIGINT', () => stop.abort());
  for (let n = 1; n <= ticks && !stop.signal.aborted; n++) {
    await Promise.all(
      searchers.map(({ searcher, state }, i) => tick(searcher, state, i === 0 ? scenario : 'walk').catch(logFailure)),
    );
    console.info(`tick ${n}/${ticks}`);
    if (n < ticks) await sleep(interval * 1000, undefined, { signal: stop.signal }).catch(() => undefined);
  }
  for (const { searcher, state } of searchers) {
    await flush(searcher, state).catch(logFailure);
  }
} finally {
  await local?.close();
}
