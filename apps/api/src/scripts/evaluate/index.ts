import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { IsraeliCases } from '@trace/schemas';
import { createDb } from '../../db';
import { LOCAL_DATABASE_URL } from '../../env';
import { caseTable, comparisonLines, skippedLines, summaryTable } from './evaluate.report';
import { evaluateCase, TOLERANCE_METERS, type CaseOutcome, type CaseResult } from './evaluate.run';

// Retrospective check of the V1 probability map against a plain ring model on the published Israeli cases (#602).
//   pnpm --filter @trace/api evaluate
// Needs the terrain layers (land cover and slope, OpenStreetMap) of the case areas in DATABASE_URL (`terrain:import`,
// `terrain:import-raster`). The tables go to stdout as Markdown.
const file = path.resolve(process.cwd(), '../../docs/research/israeli-cases/cases.json');
const cases = IsraeliCases.parse(JSON.parse(await readFile(file, 'utf8')));
const { db, close } = createDb(process.env.DATABASE_URL ?? LOCAL_DATABASE_URL);
try {
  const outcomes: CaseOutcome[] = [];
  for (const item of cases) outcomes.push(await evaluateCase(db, item));
  const results = outcomes.filter((o): o is CaseResult => !('skipped' in o));
  const sections: [string, (model: CaseResult['map']) => CaseResult['map']['exact']][] = [
    ['The found point as published (its own cell)', (model) => model.exact],
    [
      `The best cell within ${TOLERANCE_METERS / 1000} km of the found point (the points are approximate)`,
      (model) => model.tolerant,
    ],
  ];
  console.log(`Cases run: ${results.length} of ${cases.length}\n\nSkipped:\n${skippedLines(outcomes)}\n`);
  for (const [title, pick] of sections) {
    console.log(
      `## ${title}\n\n${caseTable(results, pick)}\n\n${summaryTable(results, pick)}\n\n${comparisonLines(results, pick)}\n`,
    );
  }
  console.log(
    results
      .map(
        (r) =>
          `${r.id}: layers slope=${r.layers.slope} landCover=${r.layers.landCover}, cell ${Math.round(r.cellSizeMeters)} m, terrain weight of the found cell ${r.foundCellWeight?.toFixed(2) ?? '-'}`,
      )
      .join('\n'),
  );
} finally {
  await close();
}
