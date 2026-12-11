import { dropdownOptions, type LovList } from '@/lib/lov';

export type FormulaField = { id?: string | number; label: string; type?: string; lovListId?: string; options?: string };

export const FUNCTIONS = [
  ['COUNT', 'COUNT(* WHERE condition)', 'Number of entries (that match)'],
  ['SUM', 'SUM([Field] WHERE condition)', 'Total of a column'],
  ['AVG', 'AVG([Field] WHERE condition)', 'Average of a column'],
  ['MIN', 'MIN([Field])', 'Smallest value (or smallest of several numbers)'],
  ['MAX', 'MAX([Field])', 'Largest value (or largest of several numbers)'],
  ['COUNT_DISTINCT', 'COUNT_DISTINCT([Field])', 'Number of different values'],
  ['LATEST', 'LATEST([Field])', 'Last value entered'],
  ['MEDIAN', 'MEDIAN([Field])', 'Middle value'],
  ['PERCENTILE', 'PERCENTILE([Field], 90)', 'Value below which that % of entries fall'],
  ['STDDEV', 'STDDEV([Field])', 'How spread out the values are'],
  ['COUNTIF', 'COUNTIF([Field], "value")', 'Entries where the field matches'],
  ['COUNTIFS', 'COUNTIFS([Field1], "value1", [Field2], "value2")', 'Entries matching every pair'],
  ['IF', 'IF(condition, then, otherwise)', 'One of two results by a rule'],
  ['IFS', 'IFS(condition1, result1, condition2, result2, …, otherwise)', 'First result whose rule is true'],
  ['SWITCH', 'SWITCH(value, match1, result1, …, otherwise)', 'Result for a matching value'],
  ['AND', 'AND(condition1, condition2, …)', 'True when all are true'],
  ['OR', 'OR(condition1, condition2, …)', 'True when any is true'],
  ['SAFE_DIV', 'SAFE_DIV(top, bottom, 0)', 'Divide; the last value when the bottom is 0'],
  ['ROUND', 'ROUND(number, decimals)', 'Rounded number'],
  ['ABS', 'ABS(number)', 'Number without its minus sign'],
  ['FLOOR', 'FLOOR(number)', 'Rounded down'],
  ['CEIL', 'CEIL(number)', 'Rounded up'],
  ['SQRT', 'SQRT(number)', 'Square root'],
  ['POWER', 'POWER(number, power)', 'Number to a power'],
  ['MOD', 'MOD(number, divisor)', 'Remainder of a division'],
  ['CLAMP', 'CLAMP(number, lowest, highest)', 'Number kept between two limits'],
  ['COALESCE', 'COALESCE(value1, value2, …)', "First value that isn't empty"],
  ['IFNULL', 'IFNULL(value, fallback)', 'Fallback when the value is empty'],
  ['ISNULL', 'ISNULL(value)', 'True when there is no value'],
  ['ISBLANK', 'ISBLANK(value)', 'True when empty'],
  ['LOWER', 'LOWER(text)', 'Text in lower case'],
  ['UPPER', 'UPPER(text)', 'Text in upper case'],
  ['TRIM', 'TRIM(text)', 'Text without spaces around it'],
  ['LEN', 'LEN(text)', 'Number of characters'],
  ['CONTAINS', 'CONTAINS(text, "part")', 'True when the text includes the part'],
  ['STARTS_WITH', 'STARTS_WITH(text, "start")', 'True when the text begins with it'],
  ['TODAY', 'TODAY()', "Today's date"],
  ['NOW', 'NOW()', 'Date and time now'],
  ['DATE', 'DATE(year, month, day)', 'A date'],
  ['DATEADD', 'DATEADD(date, 7, "days")', 'Date moved by an amount'],
  ['DATEDIFF', 'DATEDIFF([Start], [End], "days")', 'Time between two dates (minutes … years)'],
  ['NETWORKDAYS', 'NETWORKDAYS([Start], [End])', 'Working days between dates (add 6 for Mon–Sat)'],
  ['YEAR', 'YEAR(date)', 'Year of a date'],
  ['MONTH', 'MONTH(date)', 'Month of a date (1–12)'],
  ['DAY', 'DAY(date)', 'Day of the month'],
  ['WEEK', 'WEEK(date)', 'Week number of the year'],
  ['WEEKDAY', 'WEEKDAY(date)', '1 = Monday … 7 = Sunday'],
  ['PERIOD_START', 'PERIOD_START()', "First day of the KPI's current period"],
  ['PERIOD_END', 'PERIOD_END()', "Last day of the KPI's current period"],
  ['DAYS_IN_PERIOD', 'DAYS_IN_PERIOD()', 'Days in the current period'],
  ['WORKDAYS_IN_PERIOD', 'WORKDAYS_IN_PERIOD()', 'Working days in the current period'],
  ['WEIGHTED', 'WEIGHTED(score1, 60%, score2, 40%)', 'Weighted score; weights add up to 100%'],
  ['ACHIEVEMENT', 'ACHIEVEMENT(actual, target)', 'Actual as % of target (add "lower" if lower is better)'],
  ['TIER_SCORE', 'TIER_SCORE(actual)', "Score 0–100 from this KPI's targets"],
  ['BAND', 'BAND(score)', 'Status name of a score'],
  ['KPI', 'KPI("KPI name")', "Another KPI's actual"],
  ['KPI_SCORE', 'KPI_SCORE("KPI name")', "Another KPI's score (0–100)"],
  ['KPI_TARGET', 'KPI_TARGET("KPI name")', "Another KPI's target"],
  ['KPI_STATUS', 'KPI_STATUS("KPI name")', "Another KPI's status"],
  ['AT', 'AT(formula, PREV(1))', 'The formula for an earlier period'],
  ['PREV', 'PREV(1)', 'Periods back, used inside AT'],
  ['GROWTH', 'GROWTH(formula)', '% change from the previous period'],
  ['ROLLING_AVG', 'ROLLING_AVG(formula, 3)', 'Average over the last periods'],
  ['ROLLING_SUM', 'ROLLING_SUM(formula, 3)', 'Total over the last periods'],
  ['TREND', 'TREND(formula, 6)', 'Rise or fall per period'],
  ['AVG_OVER', 'AVG_OVER(Team, KPI("KPI name"))', 'Average across a group'],
  ['SUM_OVER', 'SUM_OVER(Team, KPI("KPI name"))', 'Total across a group'],
  ['MEDIAN_OVER', 'MEDIAN_OVER(Team, KPI("KPI name"))', 'Middle value across a group'],
  ['COUNT_OVER', 'COUNT_OVER(Team, KPI("KPI name"))', 'People in a group with a value'],
  ['PERCENTILE_OVER', 'PERCENTILE_OVER(Team, KPI("KPI name"), 90)', 'Percentile across a group'],
  ['STDDEV_OVER', 'STDDEV_OVER(Team, KPI("KPI name"))', 'Spread across a group'],
  ['RANK', 'RANK(KPI_SCORE("KPI name"), Department)', 'Position in the group (1 = best)'],
  ['PERCENT_RANK', 'PERCENT_RANK(KPI("KPI name"), Department)', '% of the group below this person'],
  ['ZSCORE', 'ZSCORE(KPI("KPI name"), Department)', 'Distance from the group average'],
].map(([name, usage, about]) => ({ name, usage, about }));

export const FUNCTION_BY_NAME: Record<string, { name: string; usage: string; about: string }> = Object.fromEntries(
  FUNCTIONS.map((f) => [f.name, f]),
);
const NO_ARGS = new Set(['TODAY', 'NOW', 'PERIOD_START', 'PERIOD_END', 'DAYS_IN_PERIOD', 'WORKDAYS_IN_PERIOD']);

const KEYWORDS = [
  ['WHERE', 'Only the entries that match, inside COUNT/SUM/AVG…'],
  ['ANCHOR', 'Which date column puts an entry in the period'],
  ['AND', 'Both conditions'], ['OR', 'Either condition'], ['NOT', 'The opposite'],
  ['IN', 'One of a list: [Field] IN ("a", "b")'], ['BETWEEN', '[Field] BETWEEN 1 AND 10'],
  ['CONTAINS', '[Field] CONTAINS "text"'], ['NONE', 'ANCHOR NONE: all time'],
  ['TRUE', 'Yes'], ['FALSE', 'No'], ['NULL', 'No value'],
  ['Team', 'Same manager'], ['Department', 'Same department'], ['Role', 'Same role'], ['Organization', 'Everyone'],
].map(([name, about]) => ({ name, about }));

const VARIABLES = ['Target', 'Required', 'Acceptable', 'Total Rows'];
const MAX_SUGGESTIONS = 8;

export type Suggestion = { label: string; detail: string; fn?: boolean; replace: [number, number]; insert: string; caret: number };
type Candidate = { label: string; detail: string; fn?: boolean };

const insideText = (before: string) => (before.replace(/\\"/g, '').match(/"/g) || []).length % 2 === 1;

export function enclosingFunction(before: string) {
  let depth = 0;
  let quoted = false;
  for (let i = before.length - 1; i >= 0; i--) {
    const c = before[i];
    if (c === '"') quoted = !quoted;
    if (quoted) continue;
    if (c === ')') depth++;
    else if (c === '(') {
      if (depth === 0) {
        const m = /([A-Za-z_][A-Za-z0-9_]*)\s*$/.exec(before.slice(0, i));
        return m ? m[1].toUpperCase() : null;
      }
      depth--;
    }
  }
  return null;
}

export function fieldValues(field: FormulaField | undefined, lovLists: Record<string, LovList>) {
  if (!field) return [];
  if (field.type === 'Yes / No') return ['Yes', 'No'];
  if (field.type !== 'Dropdown') return [];
  return dropdownOptions(field, lovLists).map((o) => String(o.value));
}

export const byLabel = (fields: FormulaField[], label: string) =>
  fields.find((f) => String(f.label).trim().toLowerCase() === String(label).trim().toLowerCase());

export function suggestionsAt(text: string, pos: number, fields: FormulaField[], kpiNames: string[], lovLists: Record<string, LovList>): Suggestion[] {
  const before = text.slice(0, pos);
  const after = text.slice(pos);
  const match = (list: Candidate[], partial: string, limit = MAX_SUGGESTIONS) => {
    const p = partial.toLowerCase();
    const starts = list.filter((x) => x.label.toLowerCase().startsWith(p));
    const contains = list.filter((x) => !x.label.toLowerCase().startsWith(p) && x.label.toLowerCase().includes(p));
    return [...starts, ...contains].slice(0, limit);
  };
  if (insideText(before)) {
    const kpiMatch = /\bKPI(?:_SCORE|_TARGET|_STATUS)?\s*\(\s*"([^"]*)$/i.exec(before);
    if (kpiMatch) {
      const partial = kpiMatch[1];
      const close = after.startsWith('"') ? '' : '")';
      return match(kpiNames.map((n) => ({ label: n, detail: 'KPI' })), partial).map((s) => ({
        ...s, replace: [pos - partial.length, pos], insert: s.label + close, caret: s.label.length + close.length,
      }));
    }
    const valueMatch = /\[([^\]]+)\]\s*(?:==|=|!=|<>)\s*"([^"]*)$/.exec(before)
      || /\[([^\]]+)\]\s+(?:NOT\s+)?IN\s*\((?:[^)]*,)?\s*"([^"]*)$/i.exec(before)
      || /COUNTIFS?\s*\((?:[^()]*,)?\s*\[([^\]]+)\]\s*,\s*"([^"]*)$/i.exec(before);
    if (valueMatch) {
      const partial = valueMatch[2];
      const close = after.startsWith('"') ? '' : '"';
      const values = fieldValues(byLabel(fields, valueMatch[1]), lovLists).map((v) => ({ label: v, detail: `value of ${valueMatch[1]}` }));
      return match(values, partial, Infinity).map((s) => ({
        ...s, replace: [pos - partial.length, pos], insert: s.label + close, caret: s.label.length + close.length,
      }));
    }
    return [];
  }
  const fieldMatch = /\[([^\]["]*)$/.exec(before);
  if (fieldMatch) {
    const partial = fieldMatch[1];
    const skipClose = after.startsWith(']') ? 1 : 0;
    const list = [
      ...fields.map((f) => ({ label: f.label, detail: f.type || 'Field' })),
      ...VARIABLES.map((v) => ({ label: v, detail: 'this KPI' })),
    ];
    return match(list, partial, Infinity).map((s) => ({
      ...s, replace: [pos - partial.length - 1, pos + skipClose], insert: `[${s.label}]`, caret: s.label.length + 2,
    }));
  }
  const wordMatch = /(?:^|[^A-Za-z0-9_\]])([A-Za-z_][A-Za-z0-9_]*)$/.exec(before);
  if (wordMatch && !/^[A-Za-z0-9_(]/.test(after)) {
    const partial = wordMatch[1];
    const list: Candidate[] = [
      ...FUNCTIONS.map((f) => ({ label: f.name, detail: f.usage, fn: true })),
      ...KEYWORDS.map((k) => ({ label: k.name, detail: k.about })),
    ];
    return match(list, partial)
      .filter((s) => s.label.toLowerCase() !== partial.toLowerCase() || s.fn)
      .map((s) => {
        const insert = s.fn ? `${s.label}()` : `${s.label} `;
        const caret = s.fn && !NO_ARGS.has(s.label) ? s.label.length + 1 : insert.length;
        return { ...s, replace: [pos - partial.length, pos] as [number, number], insert, caret };
      });
  }
  return [];
}
