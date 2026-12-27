import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { assertLocal } from '../simulate/simulate.guard';
import { signInCommander } from './commander.client';
import * as step from './commander.steps';

// The commander's side of a Field test: each step is what the commander does in Command, so a Field tester
// (a person or an agent on an emulator) can drive the mission in sync. Verify commands check what Field sent.
// TRACE_API=<url> COMMANDER_EMAIL=.. COMMANDER_PASSWORD=.. pnpm commander <step> [args]
// `start` also needs ADMIN_EMAIL and ADMIN_PASSWORD: an admin opens the mission and gives it to the commander.
//   start                          new mission with polygons A and B; prints the join code
//   assign <callsign> <A|B>        assign a searcher, or move them
//   reshape                        change polygon A's boundary
//   message <normal|important|critical> <text> [callsign]
//   pause | resume | end | stop    mission actions      remove <callsign>      status
//   verify <sos|report|sighting|location|ack|searcher> [callsign] [status]
//     prints PASS or FAIL, and exits 1 on FAIL
// TRACE_ORIGIN is the Command address the API trusts (its WEB_ORIGIN), by default http://localhost:5173.
// Without TRACE_API it talks to http://localhost:3001. A remote API is used only when TRACE_API is set.

const STATE_FILE = path.resolve(process.cwd(), '../../qa-runs/commander.json');
const USAGE = 'Usage: pnpm commander <start|assign|reshape|message|pause|resume|end|stop|remove|status|verify> [args]';

const [command, ...args] = process.argv.slice(2);
const api = process.env.TRACE_API || 'http://localhost:3001';
const { COMMANDER_EMAIL: email, COMMANDER_PASSWORD: password } = process.env;
if (!command || !email || !password) {
  console.error(
    `${USAGE}\nSet COMMANDER_EMAIL and COMMANDER_PASSWORD (and TRACE_API and TRACE_ORIGIN for a remote API).`,
  );
  process.exit(1);
}
if (!process.env.TRACE_API) assertLocal(api, 'TRACE_API');

const number = (text: string | undefined, what: string) => {
  const n = Number(text);
  if (!text || !Number.isInteger(n)) throw new Error(`${what} must be a number, got "${text}"`);
  return n;
};
const optionalNumber = (text: string | undefined, what: string) => (text ? number(text, what) : undefined);
const loadState = async (): Promise<step.State> => {
  try {
    return JSON.parse(await readFile(STATE_FILE, 'utf8'));
  } catch {
    throw new Error('No mission yet: run "pnpm commander start" first');
  }
};
const stateOf = async () => {
  const state = await loadState();
  if (state.api !== api)
    throw new Error(`The saved mission is on ${state.api}, not ${api}: run "pnpm commander start"`);
  return state;
};

try {
  const { ADMIN_EMAIL: adminEmail, ADMIN_PASSWORD: adminPassword } = process.env;
  const admin = adminEmail && adminPassword ? { email: adminEmail, password: adminPassword } : undefined;
  const client = await signInCommander(
    api,
    process.env.TRACE_ORIGIN ?? 'http://localhost:5173',
    email,
    password,
    admin,
  );
  if (command === 'start') {
    const state = await step.start(client, api);
    await mkdir(path.dirname(STATE_FILE), { recursive: true });
    await writeFile(STATE_FILE, JSON.stringify(state));
    const { lat, lng } = step.CENTER_OF_A;
    console.info(`Mission ${state.missionId}\nJOIN CODE: ${state.joinCode}\nMock GPS inside polygon A: ${lat},${lng}`);
  } else {
    const state = await stateOf();
    if (command === 'verify') {
      const [what = '', callsign, expected] = args;
      const verdict = await step.verify(client, state, what, optionalNumber(callsign, 'callsign'), expected);
      console.info(verdict.ok ? `PASS ${what}: ${verdict.detail}` : `FAIL ${what}: ${verdict.reason}`);
      process.exitCode = verdict.ok ? 0 : 1;
    } else {
      if (command === 'assign') {
        const polygon = args[1] ?? '';
        if (!step.isPolygon(polygon)) throw new Error('polygon must be A or B');
        await step.assign(client, state, number(args[0], 'callsign'), polygon);
      } else if (command === 'reshape') await step.reshape(client, state);
      else if (command === 'message')
        await step.message(client, state, args[0] ?? '', args[1] ?? '', optionalNumber(args[2], 'callsign'));
      else if (command === 'pause' || command === 'resume') await step.missionAction(client, state, command);
      else if (command === 'end') await step.endLocated(client, state);
      else if (command === 'stop') await step.stop(client, state);
      else if (command === 'remove') await step.remove(client, state, number(args[0], 'callsign'));
      else if (command !== 'status') throw new Error(USAGE);
      console.info(`OK ${command}, mission is ${await step.missionStatus(client, state)}`);
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
