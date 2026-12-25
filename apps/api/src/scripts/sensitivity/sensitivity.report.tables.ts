import type { ParameterResult, ScenarioResult } from './sensitivity.run';
import { INFLUENCE_THRESHOLDS, movement25, type Influence, type Verdict } from './sensitivity.verdict';

const STAGE_NAMES = { base: 'ספר ושטח', clues: 'רמזים', search: 'חיפוש שבוצע' } as const;
const INFLUENCE_NAMES: Record<Influence, string> = { high: 'גבוהה', medium: 'בינונית', low: 'נמוכה' };
const FACTOR_NAMES = ['−50%', '−25%', '+25%', '+50%'];

const number = (value: number): string =>
  Math.abs(value) >= 100 ? value.toFixed(0) : Number(value.toPrecision(3)).toString();

function trialCell(trial: ParameterResult['trials'][number]): string {
  const { moved, overlap50, spearman, maxZoneShift } = trial.difference;
  return `${(moved * 100).toFixed(1)}% · ${overlap50.toFixed(2)} · ${spearman.toFixed(3)} · ${maxZoneShift.toFixed(1)}${trial.clamped ? '\\*' : ''}`;
}

/** The table of one scenario: for each parameter and change, the overlap, the rank correlation and the largest zone shift. */
export function scenarioTable(result: ScenarioResult): string {
  const header = `| פרמטר | שלב | ערך נוכחי | ${FACTOR_NAMES.join(' | ')} |`;
  const lines = result.rows.map((row) => {
    const { parameter } = row;
    const cells = row.trials.map(trialCell).join(' | ');
    const mark = movement25(row, result.noise.moved) >= INFLUENCE_THRESHOLDS.high ? '**' : '';
    return `| ${mark}\`${parameter.id}\`${mark} | ${STAGE_NAMES[parameter.stage]} | ${number(row.baseline)} ${parameter.unit} | ${cells} |`;
  });
  return [header, `|${' --- |'.repeat(3 + FACTOR_NAMES.length)}`, ...lines].join('\n');
}

/** The table of what is changed: each parameter, what it is, where it lives and its value now. */
export function parametersTable(result: ScenarioResult): string {
  const lines = result.rows.map(
    ({ parameter, baseline }) =>
      `| \`${parameter.id}\` | ${parameter.label} | \`${parameter.source}\` | ${number(baseline)} ${parameter.unit} |`,
  );
  return ['| פרמטר | מה הוא | איפה בקוד | ערך נוכחי |', '| --- | --- | --- | --- |', ...lines].join('\n');
}

/** One line per parameter, the most influential first: its largest movement of the 50% line at ±25% over the scenarios. */
export function summaryTable(verdicts: readonly Verdict[], scenarioCount: number): string {
  const lines = [...verdicts]
    .sort((a, b) => b.worst - a.worst)
    .map(
      (verdict) =>
        `| \`${verdict.id}\` | **${INFLUENCE_NAMES[verdict.influence]}** | ${(verdict.worst * 100).toFixed(0)}% | ${verdict.worst > 0 ? verdict.worstScenario : '—'} | ${verdict.activeIn} מתוך ${scenarioCount} |`,
    );
  return [
    '| פרמטר | השפעה | הסתברות שעברה לתאים אחרים ב־±25% (הכי גרוע) | באיזה תרחיש | תרחישים שבהם זז |',
    '| --- | --- | --- | --- | --- |',
    ...lines,
  ].join('\n');
}
