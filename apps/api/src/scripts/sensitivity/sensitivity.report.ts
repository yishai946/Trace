import { movementChart } from './sensitivity.chart';
import { parametersTable, scenarioTable, summaryTable } from './sensitivity.report.tables';
import { FACTORS, type ScenarioResult } from './sensitivity.run';
import { INFLUENCE_THRESHOLDS, verdicts, type Verdict } from './sensitivity.verdict';

/** Written as a call so the text never looks like a color to the lint rule. */
const issue = (number: number): string => `#${number}`;

const names = (list: readonly Verdict[]): string =>
  list.length === 0 ? 'אין' : list.map((v) => `\`${v.id}\``).join(', ');

function noisy(results: readonly ScenarioResult[]): string {
  const list = results.filter((result) => result.noise.moved >= 0.05).map((result) => result.scenario.title);
  return list.length === 0
    ? ''
    : `- **תרחישים רועשים**: ${list.join(', ')}. שם התא רחב מהאחוזון 25, ושינוי של 0.1% בהרחבת המפה כבר מעביר 5% או יותר מההסתברות (בעיה ${issue(878)}). השפעה קטנה מהרעש הזה אינה ממצא, ולכן הדירוג מנכה אותו.`;
}

function conclusions(all: readonly Verdict[], results: readonly ScenarioResult[]): string {
  const high = all.filter((v) => v.influence === 'high').sort((a, b) => b.worst - a.worst);
  const medium = all.filter((v) => v.influence === 'medium').sort((a, b) => b.worst - a.worst);
  const low = all.filter((v) => v.influence === 'low' && v.worst > 0);
  const silent = all.filter((v) => v.worst === 0);
  return [
    `- **השפעה גבוהה** (שינוי של 25% מעביר לפחות ${INFLUENCE_THRESHOLDS.high * 100}% מההסתברות לתאים אחרים באחד התרחישים): ${names(high)}. אלה הפרמטרים שכדאי לכייל ראשונים מול מקרים אמיתיים (${issue(602)}), כי טעות בהם משנה את המפה.`,
    `- **השפעה בינונית** (בין ${INFLUENCE_THRESHOLDS.medium * 100}% ל־${INFLUENCE_THRESHOLDS.high * 100}%): ${names(medium)}. המפה משתנה מעט, ובדרך כלל הקו של 50% נשאר.`,
    `- **השפעה נמוכה** (פחות מ־${INFLUENCE_THRESHOLDS.medium * 100}% בכל תרחיש): ${names(low)}. אפשר להשאיר את ההערכה שלנו בלי לחשוש.`,
    silent.length > 0
      ? `- **לא זזו מעבר לרצפת הרעש באף תרחיש**: ${names(silent)}. חלקם פעילים רק כשהתנאי שלהם מתקיים (קטגוריה שנמשכת למים, מצוק בתא, סכום רמזים שעובר את התקרה), וחלקם קטנים מכדי להיראות מעל הרעש של התרחיש.`
      : '',
    noisy(results),
  ]
    .filter((line) => line !== '')
    .join('\n');
}

const METHOD = `## איך נבדק

כל תרחיש הוא מקום קבוע, קטגוריה קבועה, נוף קבוע ורמזים קבועים. המנוע הוא זה שהשרת מריץ (\`computeProbability\`, \`weightsOfFeatures\`, \`updateForCoverage\`). הסקריפט מזיז פרמטר **אחד בכל פעם** ב־${FACTORS.map((f) => `${f > 1 ? '+' : '−'}${Math.round(Math.abs(f - 1) * 100)}%`).join(', ')} ומשווה את המפה למפת הבסיס של אותו תרחיש. כל פרמטר נבדק בשלב הראשון של המפה שבו הוא פועל (ספר ושטח, אחריו רמזים, אחריהם חיפוש שבוצע), כדי שהשלבים המאוחרים לא יסתירו אותו. ארבע מדידות:

1. **הסתברות שעברה לתאים אחרים**: חצי מסכום ההפרשים בין שתי המפות, תא תא (כולל שאר העולם). זו המדידה שלפיה מדורגת ההשפעה, כי היא רציפה ולא קופצת כשתא אחד נכנס לקו או יוצא ממנו.
2. **חפיפה (Jaccard) של קו ה־Containment של 50%**: חלק התאים המשותפים לשני הקווים מתוך כל התאים בשניהם. 1 היא אותם תאים בדיוק. בקטגוריות שבהן 50% הראשונים נמצאים בכמה תאים בלבד (רדיוס 50% קטן מאוד מרדיוס 95%) תא אחד משנה את החפיפה בהרבה, ולכן היא מוצגת עם רצפת רעש.
3. **מתאם דירוג (Spearman)** בין ההסתברויות של התאים: 1 היא אותו סדר.
4. **שינוי ב־POA של אזורים קבועים**: 40 אזורים (8 גזרות של מצפן כפול 5 טבעות לפי רדיוסי 25%, 50%, 75% ו־95% של הספר), בנקודות אחוז. מוצג השינוי הגדול ביותר.

כל תא בטבלאות הוא \`הסתברות שזזה · חפיפת קו 50% · ספירמן · שינוי POA מקסימלי\`. **רצפת רעש:** שינוי של 0.1% בהרחבת המפה לא אמור להזיז כלום, אבל תא ליד הנקודה האחרונה הידועה שחוצה גבול של טבעת יכול להעביר חלק גדול מהמסה. הדירוג מנכה את הרעש של התרחיש (\`moved\` פחות רצפת הרעש), ושינוי קטן ממנו אינו ממצא. כוכבית אומרת שהשינוי נעצר בגבול התחום של הפרמטר (למשל משקל שלא עובר 1).`;

const LIMITS = `## מגבלות

- **הנוף מלאכותי.** נתוני השטח האמיתיים (OSM, כיסוי קרקע, גובה) לא נטענים בסביבה שבה הדוח נוצר, ולכן כל תרחיש הוא נוף שנבנה בקוד לפי צורת האזור (חוף, הרים, מדבר, עיר). המבנה אמיתי (רשת רחובות, נחלים, מצוקים) אבל המספרים המוחלטים תלויים בנוף. את **הדירוג בין הפרמטרים** כדאי לקרוא כתוצאה, ולא את האחוזים עצמם.
- הנוף נקבע בקובץ אחד לכל תרחיש (\`sensitivity.scenario.*.ts\`), ואפשר להחליף אותו בנתונים אמיתיים בלי לשנות את שאר הסקריפט.
- הניסיון של הנעדר לא נכנס לחישוב (החלטה ב־${issue(582)}), ולכן אינו נבדק.
- הערכים שהם מהספר (האחוזונים, חלקי טבלת מקומות המציאה, 5% מעבר לאחוזון 95) לא זזים. מי שקובע אותם הוא הספר.
- גודל התא (2% מהרדיוס, ${issue(841)}) הוא החלטה על ביצועים ולא על הסתברות, ולכן אינו נבדק.
- שינוי של 25% או 50% הוא יחסי לערך הנוכחי, גם כשמשמעותו פחות הגיונית (למשל מצוק מתחת ל־45 מעלות).`;

/** The whole report as Markdown: what was run, the summary, the verdicts and a table and a chart for each scenario. */
export function renderReport(results: readonly ScenarioResult[]): string {
  const all = verdicts(results);
  const [first] = results;
  if (!first) return '';
  const scenarios = results.map(
    (result) => `### ${result.scenario.title}

${result.scenario.description}

${result.cells.toLocaleString('en')} תאים, רדיוס 95% של הספר: ${(result.radius95Meters / 1000).toFixed(1)} ק״מ, ${result.scenario.clues.length} רמזים. מה שהמפה משאירה לשאר העולם: ${(result.rowProbability * 100).toFixed(1)}%. רצפת רעש (הגרוע מבין חמישה שינויים של 0.1% עד 0.5% בהרחבת המפה): הסתברות שזזה ${(result.noise.moved * 100).toFixed(2)}%, חפיפת קו 50%: ${result.noise.overlap50.toFixed(2)}, שינוי POA מקסימלי ${result.noise.maxZoneShift.toFixed(2)} נק׳ אחוז.

הסתברות שעברה לתאים אחרים בשינוי של עד 50% (פס מלא הוא 25%):

\`\`\`text
${movementChart(result)}
\`\`\`

${scenarioTable(result)}`,
  );
  return `# ניתוח רגישות לפרמטרים המעוצבים של מפת ההסתברות

נוצר אוטומטית בפקודה \`pnpm --filter @trace/api sensitivity\` (${issue(601)}). אין לערוך ידנית: מריצים שוב.

מפת ההסתברות נשענת על מספרים מהספר של Koester ועל מספרים שהצוות קבע בעצמו. הדוח מראה כמה המפה משתנה כשמזיזים כל אחד מהמספרים שלנו, כדי לדעת על אילו מהם צריך לדאוג ואילו כמעט לא משנים.

## מסקנות

${conclusions(all, results)}

${summaryTable(all, results.length)}

הגבולות בין גבוהה, בינונית ונמוכה הם בחירה שלנו (בקובץ \`sensitivity.verdict.ts\`). אם התוצאות מרמזות לשנות פרמטר, זה ממצא לדיון ולא שינוי שהדוח מבצע.

${METHOD}

${LIMITS}

## מה נבדק

${parametersTable(first)}

## תוצאות לפי תרחיש

${scenarios.join('\n\n')}
`;
}
