import type { Id } from './kpi-model';
import type { DtFormDraft } from './use-register-form';

export type KpiFormDraft = {
  kind: 'kpiForm';
  isKpiCreateMode: boolean;
  selectedKpiId: Id | null;
  name: string;
  department: string;
  targetType: string;
  indicatorType: string;
  description: string;
  dataTemplateName: string;
  calculationType: string;
  calculationField: string;
  formula: string;
  rolesReturnTo: string | null;
  rolesDraft: { department?: string } | null;
};
export type ReturnState = {
  draft?: KpiFormDraft | DtFormDraft;
  newDepartment?: { _id: string; departmentName: string };
  rolesReturnTo?: string;
  rolesDraft?: { department?: string } | null;
};
export type FormulaModalState = {
  open: boolean;
  kpiId?: Id | null;
  kpiName?: string;
  targetType?: string;
  dataTemplateName?: string;
  initialFormula?: string;
  onApplyCallback?: ((formula: string) => void) | null;
};
export type KpisPageProps = { apiBase?: string; onSaved?: () => void; pageMode?: string; agentId?: string };
