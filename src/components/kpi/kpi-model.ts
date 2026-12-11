import type * as XLSXStyleModule from 'xlsx-js-style';

import { toIndicatorType, toTargetType } from '@/lib/lov';

export const BP_PRIMARY = '#185FA5';
export const BP_ACCENT = '#378ADD';
export const BP_BORDER = '#e2e8f0';
export const KPI_ACCENT = '#185FA5';
export const C_TEAL = '#0891b2';
export const REGISTER_ACCENT = '#0891b2';
export const C_PURPLE = '#7c3aed';
export const PAGE_BG = '#F5F4FB';
export const KPI_MODULE = 'kpi-templates';

export const FIELD_TYPES = ['Text', 'Number', 'Percentage (%)', 'Date', 'Time', 'Duration', 'Dropdown', 'Yes / No'];

export type Id = string | number;
export type Severity = 'success' | 'error' | 'warning' | 'info';

export type RegisterField = {
  id?: Id;
  label: string;
  name?: string;
  type: string;
  description?: string;
  options?: string;
  lovListId?: string;
};

export type DataTemplate = {
  id: Id;
  name: string;
  templateName?: string;
  department: string;
  calculationType?: string;
  calculationField?: string;
  source?: string;
  isNew?: boolean;
  fields: RegisterField[];
};

export type KpiItem = {
  id: Id;
  name: string;
  department?: string;
  targetType?: string;
  indicatorType?: string;
  description?: string;
  templateDescription?: string;
  dataTemplateName?: string;
  templateName?: string;
  calculationType?: string;
  calculationField?: string;
  formula?: string;
  source?: string;
  isNew?: boolean;
};

export type Department = { _id?: string; departmentName?: string; name?: string; isAll?: boolean };

type ApiField = { label?: string; type?: string; description?: string; options?: unknown; lovListId?: string };
export type ApiKpi = Record<string, unknown> & { _id?: Id; id?: Id; formula?: unknown; calculationFormula?: unknown };
export type ApiDataTemplate = {
  _id?: Id;
  id?: Id;
  name?: string;
  department?: string;
  calculationType?: string;
  calculationField?: string;
  source?: string;
  fields?: ApiField[];
};

export const HEADER_STYLE = {
  fill: { patternType: 'solid', fgColor: { rgb: '185FA5' } },
  font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 11 },
  alignment: { horizontal: 'center', vertical: 'center' },
};

export function styleHeaders(XLSXStyle: typeof XLSXStyleModule, ws: XLSXStyleModule.WorkSheet, numCols: number) {
  for (let c = 0; c < numCols; c++) {
    const cell = ws[XLSXStyle.utils.encode_cell({ r: 0, c })] as (XLSXStyleModule.CellObject & { s?: typeof HEADER_STYLE }) | undefined;
    if (cell) cell.s = HEADER_STYLE;
  }
}

export function formatFormulaString(f: unknown): string {
  if (!f) return '';
  if (typeof f === 'string') return f;
  if (typeof f === 'object') {
    const o = f as Record<string, unknown>;
    if (o.formula) return String(o.formula);
    if (o.raw) return String(o.raw);
    if (o.calculationFormula) return String(o.calculationFormula);
    if (o.displayExpression) return String(o.displayExpression);
    if (o.expression) return String(o.expression);
    if (Array.isArray(o.steps)) {
      return (o.steps as { description?: string; formula?: string }[]).map((s) => s.description || s.formula || '').filter(Boolean).join('; ');
    }
    try {
      return JSON.stringify(f);
    } catch {
      return '';
    }
  }
  return String(f);
}

export function parseFormulaToCalculation(f: unknown): { calculationType: string; calculationField: string } {
  if (!f) return { calculationType: 'count_rows', calculationField: '' };
  const str = String(f).trim();
  const sumMatch = str.match(/^SUM\(\[?([^\]]+)\]?\)$/i);
  if (sumMatch) return { calculationType: 'sum_field', calculationField: sumMatch[1].trim() };
  const avgMatch = str.match(/^AVG\(\[?([^\]]+)\]?\)$/i);
  if (avgMatch) return { calculationType: 'average_field', calculationField: avgMatch[1].trim() };
  const countDistMatch = str.match(/^COUNT_DISTINCT\(\[?([^\]]+)\]?\)$/i);
  if (countDistMatch) return { calculationType: 'count_distinct', calculationField: countDistMatch[1].trim() };
  if (/^COUNT\(/i.test(str)) return { calculationType: 'count_rows', calculationField: '' };
  return { calculationType: 'formula', calculationField: '' };
}

let kid = 700;
export const uid = () => ++kid;

export function normalizeDept(name: unknown) {
  if (!name) return 'Uncategorized';
  const clean = String(name).trim().replace(/\s+/g, ' ');
  if (/^product(s)?\s*&\s*innovation$/i.test(clean)) return 'Products & Innovation';
  return clean;
}

export function safeKpiString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'object') {
    const o = val as Record<string, unknown>;
    if (o.departmentName) return safeKpiString(o.departmentName);
    if (o.name) return safeKpiString(o.name);
    if (o.label) return safeKpiString(o.label);
    if (o.title) return safeKpiString(o.title);
    if (o.templateName) return safeKpiString(o.templateName);
    if (typeof o.toString === 'function' && o.toString !== Object.prototype.toString) {
      const s = String(o.toString());
      if (s && s !== '[object Object]') return s.trim();
    }
  }
  return '';
}

const cleanTemplateName = (s: unknown) =>
  String(s || '')
    .trim()
    .toLowerCase()
    .replace(/templates?|reports?|trackers?|scorecards?|logs?/gi, '')
    .replace(/[^a-z0-9]/gi, '')
    .trim();

export function buildTemplateLookup(dataTemplates: DataTemplate[]) {
  const map = new Map<string, DataTemplate>();
  (dataTemplates || []).forEach((dt) => {
    const name = safeKpiString(dt?.name).trim();
    if (!name) return;
    const raw = name.toLowerCase();
    const alpha = raw.replace(/[^a-z0-9]/gi, '');
    const cleaned = cleanTemplateName(raw);
    if (raw && !map.has(raw)) map.set(raw, dt);
    if (alpha && !map.has(alpha)) map.set(alpha, dt);
    if (cleaned && !map.has(cleaned)) map.set(cleaned, dt);
  });
  return map;
}

export function findTemplateByName(name: unknown, templateLookup: Map<string, DataTemplate>, dataTemplates: DataTemplate[]) {
  const targetStr = typeof name === 'string' ? name.trim() : safeKpiString((name as { name?: unknown } | null)?.name || name).trim();
  if (!targetStr) return undefined;
  const targetRaw = targetStr.toLowerCase();
  if (templateLookup.has(targetRaw)) return templateLookup.get(targetRaw);
  const targetAlpha = targetRaw.replace(/[^a-z0-9]/gi, '');
  if (targetAlpha && templateLookup.has(targetAlpha)) return templateLookup.get(targetAlpha);
  const targetClean = cleanTemplateName(targetRaw);
  if (targetClean && templateLookup.has(targetClean)) return templateLookup.get(targetClean);
  return dataTemplates.find((dt) => {
    const dtRaw = safeKpiString(dt?.name).toLowerCase();
    return dtRaw && targetRaw && (dtRaw.includes(targetRaw) || targetRaw.includes(dtRaw));
  });
}

const DESC_WORDS = [
  'bug', 'error', 'defect', 'rework', 'latency', 'lead time', 'cycle time', 'incident', 'downtime', 'reopen',
  'rejection', 'unclear spec', 'turnaround', 'escalat', 'churn', 'resolution time', 'time-to-', 'time to ', '(days)',
];
const ASC_WORDS = [
  'perform', 'rating', 'quality', 'adopt', 'task', 'completed', 'velocity', 'accuracy', 'score', 'output', 'growth',
  'uptime', 'coverage', 'retention', 'delivery', 'speed', 'efficiency', 'satisfaction', 'nps',
];

export const isDescending = (k: Record<string, unknown> | null | undefined): boolean => {
  if (!k) return false;
  const explicitType = toTargetType(k.targetType || k.TargetType || k.direction);
  if (explicitType) return explicitType === 'DESC';
  const minVal = Number(k.min ?? k.acceptable ?? k.Acceptable ?? 0);
  const strVal = Number(k.str ?? k.target ?? k.Target ?? 0);
  if (minVal > strVal && strVal > 0) return true;
  const name = String(k.name || k.kpiName || '').toLowerCase();
  if (DESC_WORDS.some((w) => name.includes(w)) || (name.includes('days') && !name.includes('present') && !name.includes('attended'))) {
    return true;
  }
  if (ASC_WORDS.some((w) => name.includes(w))) return false;
  return false;
};

const str = (v: unknown) => (v == null ? '' : String(v));

export function mapKpiFromApi(k: ApiKpi): KpiItem {
  let form = formatFormulaString(k.formula || k.calculationFormula || '');
  if (!form) {
    if (k.calculationType === 'sum_field' && k.calculationField) form = `SUM([${str(k.calculationField)}])`;
    else if (k.calculationType === 'average_field' && k.calculationField) form = `AVG([${str(k.calculationField)}])`;
  }
  return {
    id: k._id || k.id || uid(),
    name: str(k.name),
    department: str(k.department),
    targetType: isDescending(k) ? 'DESC' : 'ASC',
    indicatorType: toIndicatorType(k.indicatorType) || '',
    description: str(k.templateDescription),
    dataTemplateName: str(k.templateName || k.dataTemplateName),
    calculationType: str(k.calculationType) || 'count_rows',
    calculationField: str(k.calculationField),
    formula: form,
    source: k.source === 'master' ? 'master' : 'user',
  };
}

export function mapDtFromApi(dt: ApiDataTemplate): DataTemplate {
  return {
    id: dt._id || dt.id || uid(),
    name: dt.name || '',
    department: dt.department || '',
    calculationType: dt.calculationType || 'count_rows',
    calculationField: dt.calculationField || '',
    source: dt.source === 'master' ? 'master' : 'user',
    fields: Array.isArray(dt.fields)
      ? dt.fields.map((f) => ({
          id: uid(),
          label: f.label || '',
          type: f.type || 'Text',
          description: f.description || '',
          options: Array.isArray(f.options) ? f.options.join(', ') : '',
          lovListId: f.lovListId || undefined,
        }))
      : [],
  };
}

export function toKpiTemplatePayload(list: KpiItem[]) {
  return list
    .filter((k) => k.name?.trim())
    .map(({ name, department, targetType, indicatorType, description, dataTemplateName, calculationType, calculationField, formula, source }) => ({
      name: name?.trim() || '',
      department: department?.trim() || '',
      targetType: toTargetType(targetType) || 'ASC',
      indicatorType: toIndicatorType(indicatorType) || '',
      templateDescription: description?.trim() || '',
      templateName: dataTemplateName?.trim() || '',
      calculationType: calculationType || 'count_rows',
      calculationField: calculationField || '',
      formula: formula || '',
      source: source || 'user',
    }));
}

export function toDataTemplatePayload(list: DataTemplate[]) {
  return list
    .filter((d) => d.name?.trim())
    .map(({ name, department, fields, source, calculationType, calculationField }) => ({
      name: name.trim(),
      department: department || '',
      source: source || 'user',
      calculationType: calculationType || 'count_rows',
      calculationField: calculationField || '',
      fields: (fields || [])
        .filter((f) => f.label?.trim())
        .map(({ label, type, description, options, lovListId }) => ({
          label: label.trim(),
          type: type || 'Text',
          description: description || '',
          options: typeof options === 'string'
            ? options.split(',').map((s) => s.trim()).filter(Boolean)
            : Array.isArray(options) ? options : [],
          ...(type === 'Dropdown' && lovListId ? { lovListId } : {}),
        })),
    }));
}

export function filterAdminKpis(kpis: KpiItem[], kpiSearchQuery: string) {
  if (!kpiSearchQuery.trim()) return kpis;
  const q = kpiSearchQuery.toLowerCase();
  return kpis.filter(
    (k) =>
      k.name?.toLowerCase().includes(q) ||
      k.department?.toLowerCase().includes(q) ||
      k.description?.toLowerCase().includes(q) ||
      k.dataTemplateName?.toLowerCase().includes(q) ||
      k.formula?.toLowerCase().includes(q),
  );
}

export function filterAdminDts(dataTemplates: DataTemplate[], dtSearchQuery: string) {
  if (!dtSearchQuery.trim()) return dataTemplates;
  const q = dtSearchQuery.toLowerCase();
  return dataTemplates.filter(
    (d) =>
      d.name?.toLowerCase().includes(q) ||
      d.department?.toLowerCase().includes(q) ||
      d.fields?.some((f) => f.label?.toLowerCase().includes(q) || f.type?.toLowerCase().includes(q) || f.description?.toLowerCase().includes(q)),
  );
}

const isAllDept = (name: unknown) => /^all departments?$/i.test(String(name || '').trim().replace(/\s+/g, ' '));

export function groupByDepartment<T extends { department?: string }>(list: T[]): [string, T[]][] {
  const map: Record<string, T[]> = {};
  list.forEach((item) => {
    const dept = normalizeDept(item.department);
    if (!map[dept]) map[dept] = [];
    map[dept].push(item);
  });
  return Object.entries(map).sort(([a], [b]) => (isAllDept(b) ? 1 : 0) - (isAllDept(a) ? 1 : 0));
}

const ALL_NAME_RE = /^all departments?$/i;
export const departmentLabel = (d: Department | string) => (typeof d === 'string' ? d : d?.departmentName || '');
export const isAllDepartment = (d: Department | string) =>
  d && typeof d === 'object' ? !!d.isAll : ALL_NAME_RE.test(String(d || '').trim().replace(/\s+/g, ' '));
export const allDepartmentsFirst = (list: Department[]) =>
  [...(list || [])].sort((a, b) => (isAllDepartment(b) ? 1 : 0) - (isAllDepartment(a) ? 1 : 0));
