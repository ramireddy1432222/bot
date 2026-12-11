/**
 * Port of the web app's `kpiHelpers.js`: shared colours, types and formula helpers
 * for the KPI screens.
 *
 * The colour values are matched to the admin dashboard's palette; check them
 * against the web file and adjust if they differ.
 */

/* ─── colours ─────────────────────────────────────────────────── */
export const PAGE_BG = '#eef2f8';
export const BP_BORDER = '#e2e8f0';
export const BP_ACCENT = '#378ADD';
export const BP_PRIMARY = '#185FA5';
export const C_TEAL = '#0d9488';
export const C_PURPLE = '#7c3aed';
export const KPI_ACCENT = '#185FA5';
export const KPI_ACCENT_DARK = '#124b82';
export const REGISTER_ACCENT = '#0891b2';
export const REGISTER_ACCENT_DARK = '#0e7490';
export const ERROR = '#d32f2f';

/* ─── types ───────────────────────────────────────────────────── */
export type Department = { _id: string; departmentName: string };

export type RegisterField = {
  id?: string;
  name?: string;
  label?: string;
  type?: string;
  description?: string;
  /** The choices, for a Dropdown field that types its own. */
  options?: string[];
  /** For a Dropdown field that uses a ready-made list: the list's id (see option-lists). */
  optionList?: string;
};

export type TransactionRegister = {
  _id: string;
  name: string;
  department?: string;
  description?: string;
  fields: RegisterField[];
};

/** '' = no formula yet, 'custom' = a formula that isn't one of the simple shapes. */
export type CalculationType = '' | 'count' | 'sum_field' | 'average_field' | 'count_distinct' | 'custom';

export type Kpi = {
  id: string;
  name: string;
  department: string;
  targetType: string;
  indicatorType: string;
  description: string;
  dataTemplateName: string;
  calculationType: CalculationType;
  calculationField: string;
  formula: string;
};

/** The unsaved form, carried along when the admin leaves to create a register. */
export type KpiDraft = Kpi & { isNew: boolean };

/* ─── helpers ─────────────────────────────────────────────────── */
export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** What a register field is called in formulas and pickers. */
export const fieldName = (f: RegisterField) => f.label || f.name || '';

/** Calculation types that work on one chosen register field. */
export const FIELD_CALCULATIONS: CalculationType[] = ['sum_field', 'average_field', 'count_distinct'];

/** The formula for a simple calculation, e.g. ('sum_field', 'Amount') → SUM([Amount]). */
export function buildFormula(calculationType: CalculationType, field: string): string {
  switch (calculationType) {
    case 'count':
      return 'COUNT([*])';
    case 'sum_field':
      return field ? `SUM([${field}])` : '';
    case 'average_field':
      return field ? `AVG([${field}])` : '';
    case 'count_distinct':
      return field ? `COUNT(DISTINCT [${field}])` : '';
    default:
      return '';
  }
}

/**
 * Reads a formula back into a calculation type and field, so the form's
 * "Select Column / Field" picker follows what was typed.
 */
export function parseFormulaToCalculation(formula: string): {
  calculationType: CalculationType;
  calculationField: string;
} {
  const f = formula.trim();
  if (!f) return { calculationType: '', calculationField: '' };
  if (/^COUNT\(\s*\[\*\]\s*\)$/i.test(f)) return { calculationType: 'count', calculationField: '' };

  const distinct = f.match(/^COUNT\(\s*DISTINCT\s*\[([^\]]+)\]\s*\)$/i) ?? f.match(/^COUNT_DISTINCT\(\s*\[([^\]]+)\]\s*\)$/i);
  if (distinct) return { calculationType: 'count_distinct', calculationField: distinct[1].trim() };

  const sum = f.match(/^SUM\(\s*\[([^\]]+)\]\s*\)$/i);
  if (sum) return { calculationType: 'sum_field', calculationField: sum[1].trim() };

  const avg = f.match(/^(?:AVG|AVERAGE)\(\s*\[([^\]]+)\]\s*\)$/i);
  if (avg) return { calculationType: 'average_field', calculationField: avg[1].trim() };

  return { calculationType: 'custom', calculationField: '' };
}
