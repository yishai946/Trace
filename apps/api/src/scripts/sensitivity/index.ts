import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderReport } from './sensitivity.report';
import { runScenario, type ScenarioResult } from './sensitivity.run';
import { SCENARIOS } from './sensitivity.scenarios';

// The sensitivity analysis of the parameters that are ours in the probability map (issue 601). One command, no database:
// pnpm --filter @trace/api sensitivity
// It writes docs/research/sensitivity.md; run `pnpm format` after it, as the repository formats its documents.
const report = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../../docs/research/sensitivity.md',
);

const results: ScenarioResult[] = [];
for (const scenario of SCENARIOS) {
  results.push(await runScenario(scenario));
  console.info(`${scenario.id}: done`);
}
await writeFile(report, renderReport(results));
console.info(`Wrote ${report}`);
