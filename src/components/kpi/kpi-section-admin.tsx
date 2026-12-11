import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import AiAssistTextField from '@/components/ui/ai-assist-text-field';
import type { AskConfirm } from '@/components/ui/confirm-dialog';
import { AppButton, AutocompleteField, SelectField, TextField } from '@/components/ui/form-controls';
import SaveButton from '@/components/ui/save-button';
import { useLov, useTargetDirectionOptions } from '@/lib/lov';

import {
  BP_BORDER,
  BP_PRIMARY,
  C_PURPLE,
  C_TEAL,
  KPI_ACCENT,
  PAGE_BG,
  parseFormulaToCalculation,
  uid,
  type DataTemplate,
  type Department,
  type Id,
  type KpiItem,
  type RegisterField,
} from './kpi-model';
import { DepartmentAutocomplete, FieldTitle, InlineLink, KIcon, KICONS, Paper, Pill } from './kpi-ui';

export type OpenFormulaModal = (
  k: Partial<KpiItem> | null,
  dtNameOverride?: string,
  currentFormulaOverride?: string,
  onApplyCallback?: (formula: string) => void,
) => void;

export type KpiSectionAdminProps = {
  pageMode?: string;
  showKpiForm: boolean;
  resetKpiForm: () => void;
  isKpiCreateMode: boolean;
  kpiFormName: string;
  setKpiFormName: (v: string) => void;
  departments: Department[];
  kpiFormDepartment: string;
  setKpiFormDepartment: (v: string) => void;
  canCreateDepartment: boolean;
  goCreateDepartmentFromKpi: () => void;
  kpiFormTargetType: string;
  setKpiFormTargetType: (v: string) => void;
  kpiFormIndicatorType: string;
  setKpiFormIndicatorType: (v: string) => void;
  kpiFormDescription: string;
  setKpiFormDescription: (v: string) => void;
  dataTemplateNames: string[];
  kpiFormDataTemplateName: string;
  handleRegisterChange: (v: string) => void;
  selectedKpiId: Id | null;
  kpiFormCalculationType: string;
  kpiFormCalculationField: string;
  kpiFormFormula: string;
  setKpiFormFormula: (v: string) => void;
  setKpiFormCalculationType: (v: string) => void;
  setKpiFormCalculationField: (v: string) => void;
  handleRedirectToAddRegister: (draft: KpiItem, source?: string) => void;
  selectedRegisterObj: DataTemplate | null;
  selectedRegisterFields: RegisterField[];
  handleCalcFieldChange: (v: string) => void;
  handleOpenFormulaModal: OpenFormulaModal;
  askConfirm: AskConfirm;
  handleDeleteKpi: (id: Id) => Promise<void>;
  handleSaveKpiForm: () => Promise<void>;
  kpiLoading: boolean;
  kpis: KpiItem[];
  handleKpisDownload: () => void;
  onUploadKpis: () => void;
  openCreateKpiMode: () => void;
  isMobile: boolean;
  viewingKpi: KpiItem | null;
  kpiListPanel: ReactNode;
  kpiDetailPanel: ReactNode;
  emptyKpiDetailState: ReactNode;
};

const fieldName = (f: RegisterField) => f.label || f.name || '';

export default function KpiSectionAdmin(p: KpiSectionAdminProps) {
  const directionOptions = useTargetDirectionOptions();
  const indicatorTypes = useLov('KPI_INDICATOR_TYPE');
  const descriptionContext = {
    'KPI name': p.kpiFormName,
    Department: p.kpiFormDepartment,
    'Target direction': directionOptions.find((d) => d.code === p.kpiFormTargetType)?.label || '',
    'Indicator type': indicatorTypes.find((it) => it.code === p.kpiFormIndicatorType)?.label || '',
    'Transaction register': p.kpiFormDataTemplateName,
    'Register fields': (p.selectedRegisterFields || []).map(fieldName).filter(Boolean).join(', '),
    Formula: p.kpiFormFormula,
  };
  const applyFormulaText = (text: string) => {
    p.setKpiFormFormula(text);
    const { calculationType, calculationField } = parseFormulaToCalculation(text);
    p.setKpiFormCalculationType(calculationType);
    p.setKpiFormCalculationField(calculationField);
  };

  return (
    <View className="flex-1 p-3 sm:p-6" style={{ backgroundColor: PAGE_BG, borderRadius: p.pageMode ? 0 : 12 }}>
      {p.showKpiForm ? (
        <View>
          <View className="mb-6">
            <Pressable
              accessibilityRole="button"
              onPress={p.resetKpiForm}
              className="mb-5 flex-row items-center gap-1.5 self-start rounded-lg bg-[#f8fafc] px-3 py-1 hover:border-[#378ADD]"
              style={{ borderWidth: 1, borderColor: BP_BORDER }}>
              <KIcon name={KICONS.back} size={13} color="#64748b" />
              <Text className="text-[13px] font-semibold text-[#64748b]">Back to KPIs</Text>
            </Pressable>
            <Text className="mb-1 text-[22px] font-extrabold text-[#16223f]">{p.isKpiCreateMode ? 'Create New KPI' : 'Edit KPI'}</Text>
            <Text className="text-[14px] text-[#64748b]">
              {p.isKpiCreateMode
                ? 'Fill in the basics, then choose the transaction register & calculation logic for this KPI.'
                : "Update the KPI's details, transaction register, or calculation formula."}
            </Text>
          </View>

          <View className="gap-5 md:flex-row md:items-start">
            <View className="w-full md:w-[340px]">
              <Paper className="p-5">
                <Text className="mb-4 text-[11px] font-bold uppercase text-[#94a3b8]" style={{ letterSpacing: 0.6 }}>
                  KPI Basics
                </Text>
                <View className="mb-[18px]">
                  <FieldTitle>KPI Name *</FieldTitle>
                  <TextField placeholder="e.g. Total Revenue" value={p.kpiFormName} onChangeText={p.setKpiFormName} />
                </View>
                <View className="mb-[18px]">
                  <FieldTitle>Department *</FieldTitle>
                  <DepartmentAutocomplete
                    departments={p.departments}
                    value={p.kpiFormDepartment}
                    onChange={p.setKpiFormDepartment}
                    placeholder="Select or type department"
                  />
                  {p.canCreateDepartment && (
                    <InlineLink label="Don't see your department? Create one" color={BP_PRIMARY} onPress={p.goCreateDepartmentFromKpi} />
                  )}
                </View>
                <View className="mb-[18px]">
                  <FieldTitle>Target Direction</FieldTitle>
                  <SelectField
                    title="Target Direction"
                    value={p.kpiFormTargetType}
                    options={directionOptions.map((d) => ({ value: d.code, label: d.label }))}
                    onChange={p.setKpiFormTargetType}
                  />
                </View>
                <View className="mb-[18px]">
                  <FieldTitle>Indicator Type</FieldTitle>
                  <View className="flex-row flex-wrap gap-1.5">
                    {indicatorTypes.map((it) => {
                      const active = p.kpiFormIndicatorType === it.code;
                      return (
                        <Pressable
                          key={it.code}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => p.setKpiFormIndicatorType(active ? '' : it.code)}
                          className="rounded-full px-3.5 py-1.5"
                          style={{ borderWidth: 1.5, borderColor: active ? BP_PRIMARY : '#cbd5e1', backgroundColor: active ? BP_PRIMARY : '#fff' }}>
                          <Text className="text-[12.5px] font-bold" style={{ color: active ? '#fff' : '#334155' }}>
                            {it.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text className="mt-1.5 text-[11.5px] text-[#94a3b8]">
                    Optional. Pre-selected when this KPI is assigned; it can still be changed there.
                  </Text>
                </View>
                <View>
                  <FieldTitle>Description</FieldTitle>
                  <AiAssistTextField
                    fieldType="kpi_description"
                    context={descriptionContext}
                    subjectKey="KPI name"
                    placeholder="Briefly describe what this KPI measures..."
                    multiline
                    rows={3}
                    value={p.kpiFormDescription}
                    onChangeText={p.setKpiFormDescription}
                  />
                </View>
              </Paper>
            </View>

            <View className="w-full min-w-0 gap-5 md:flex-1">
              <Paper className="p-5">
                <View className="mb-1 flex-row items-center gap-2">
                  <KIcon name={KICONS.table} size={18} color={C_TEAL} />
                  <Text className="text-[15px] font-bold text-[#16223f]">Transaction Register</Text>
                </View>
                <Text className="mb-4 text-[12.5px] text-[#64748b]">
                  Link this KPI to a transaction register so entries can be aggregated automatically.
                </Text>
                <View className="mb-4">
                  <FieldTitle>Select Transaction Register</FieldTitle>
                  <AutocompleteField
                    title="Transaction Register"
                    placeholder="Search or select a transaction register"
                    options={p.dataTemplateNames}
                    value={p.kpiFormDataTemplateName || ''}
                    onChange={(v) => p.handleRegisterChange(v || '')}
                  />
                  <InlineLink
                    label="Don't see your transaction register? Create one"
                    color={C_TEAL}
                    onPress={() =>
                      p.handleRedirectToAddRegister(
                        {
                          id: p.selectedKpiId || uid(),
                          name: p.kpiFormName,
                          department: p.kpiFormDepartment,
                          targetType: p.kpiFormTargetType,
                          indicatorType: p.kpiFormIndicatorType,
                          description: p.kpiFormDescription,
                          dataTemplateName: p.kpiFormDataTemplateName,
                          calculationType: p.kpiFormCalculationType,
                          calculationField: p.kpiFormCalculationField,
                          formula: p.kpiFormFormula,
                          isNew: p.isKpiCreateMode,
                        },
                        'adminForm',
                      )
                    }
                  />
                </View>
                {p.selectedRegisterObj && (
                  <View className="rounded-lg bg-[#f8fafc] p-3" style={{ borderWidth: 1, borderColor: BP_BORDER }}>
                    <View className="mb-2 flex-row items-center justify-between gap-2">
                      <Text className="text-[12.5px] font-bold text-[#334155]">Available Fields ({p.selectedRegisterFields.length})</Text>
                      <Pill label={p.selectedRegisterObj.department || 'General'} color="#334155" bg="#e2e8f0" height={20} fontSize={11} />
                    </View>
                    {p.selectedRegisterFields.length === 0 ? (
                      <Text className="text-[12px] text-[#94a3b8]">No fields defined in this register yet.</Text>
                    ) : (
                      <View className="flex-row flex-wrap gap-1.5">
                        {p.selectedRegisterFields.map((f, idx) => {
                          const on = p.kpiFormCalculationField === fieldName(f);
                          return (
                            <Pill
                              key={String(f.id ?? idx)}
                              label={`${fieldName(f)} (${f.type || 'Text'})`}
                              color={on ? C_TEAL : '#475569'}
                              bg={on ? `${C_TEAL}18` : '#fff'}
                              border={on ? C_TEAL : BP_BORDER}
                              bold={on}
                            />
                          );
                        })}
                      </View>
                    )}
                  </View>
                )}
              </Paper>

              <Paper className="p-5">
                <View className="mb-1 flex-row items-center gap-2">
                  <KIcon name={KICONS.calculate} size={18} color={C_PURPLE} />
                  <Text className="text-[15px] font-bold text-[#16223f]">Calculation Logic & Formula</Text>
                </View>
                <Text className="mb-4 text-[12.5px] text-[#64748b]">Define how this KPI is measured from the transaction register.</Text>
                {['sum_field', 'average_field', 'count_distinct'].includes(p.kpiFormCalculationType) && (
                  <View className="mb-[18px]">
                    <FieldTitle>Select Column / Field</FieldTitle>
                    <SelectField
                      title="Column / Field"
                      placeholder="-- Select a field --"
                      value={p.kpiFormCalculationField}
                      options={p.selectedRegisterFields.map((f) => ({ value: fieldName(f), label: `${fieldName(f)} (${f.type || 'Text'})` }))}
                      onChange={p.handleCalcFieldChange}
                    />
                  </View>
                )}
                <View className="mb-2">
                  <View className="mb-1.5 flex-row items-center justify-between gap-2">
                    <FieldTitle style={{ marginBottom: 0 }}>Formula Expression</FieldTitle>
                    <AppButton
                      variant="text"
                      color={C_PURPLE}
                      startIcon={KICONS.sparkles}
                      label="Formula Builder"
                      onPress={() =>
                        p.handleOpenFormulaModal(
                          {
                            id: p.selectedKpiId ?? undefined,
                            name: p.kpiFormName,
                            targetType: p.kpiFormTargetType,
                            dataTemplateName: p.kpiFormDataTemplateName,
                            formula: p.kpiFormFormula,
                          },
                          p.kpiFormDataTemplateName,
                          p.kpiFormFormula,
                          applyFormulaText,
                        )
                      }
                    />
                  </View>
                  <TextField
                    mono
                    filled
                    startIcon={KICONS.functions}
                    startIconColor={C_PURPLE}
                    placeholder="e.g. COUNT([*]) or SUM([Amount])"
                    value={p.kpiFormFormula}
                    onChangeText={applyFormulaText}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </Paper>
            </View>
          </View>

          <Paper className="mt-5 flex-row flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <Text className="min-w-[220px] flex-1 text-[12.5px] text-[#94a3b8]">
              KPIs define measurable target metrics linked to transaction registers.
            </Text>
            <View className="flex-row flex-wrap gap-2.5">
              {!p.isKpiCreateMode && (
                <SaveButton
                  label="Delete"
                  color="error"
                  variant="outlined"
                  onClick={() =>
                    p.askConfirm(
                      'Delete KPI?',
                      'Are you sure you want to delete this KPI template?',
                      () => p.handleDeleteKpi(p.selectedKpiId as Id),
                      'Delete',
                      'error',
                    )
                  }
                />
              )}
              <AppButton variant="outlined" label="Cancel" onPress={p.resetKpiForm} />
              <SaveButton
                label={p.isKpiCreateMode ? 'Create KPI' : 'Save KPI'}
                onClick={() =>
                  p.askConfirm(
                    p.isKpiCreateMode ? 'Create KPI?' : 'Save KPI?',
                    p.isKpiCreateMode ? 'Are you sure you want to create this KPI template?' : 'Are you sure you want to save changes to this KPI?',
                    p.handleSaveKpiForm,
                    p.isKpiCreateMode ? 'Create' : 'Save',
                    'primary',
                  )
                }
              />
            </View>
          </Paper>
        </View>
      ) : (
        <View>
          <View className="mb-5 flex-row flex-wrap items-center justify-between gap-4">
            <View className="flex-row items-center gap-2.5">
              <Text className="text-[22px] font-extrabold text-[#16223f]">KPIs</Text>
              <Pill label={p.kpiLoading ? 'Loading…' : `${p.kpis.length} total`} color={KPI_ACCENT} bg={`${KPI_ACCENT}18`} bold fontSize={11} />
            </View>
            <View className="flex-row flex-wrap items-center gap-2">
              <AppButton size="small" variant="outlined" startIcon={KICONS.download} label="Download Template" onPress={p.handleKpisDownload} disabled={p.kpiLoading} />
              <AppButton size="small" variant="outlined" startIcon={KICONS.upload} label="Upload" onPress={p.onUploadKpis} disabled={p.kpiLoading} />
              <AppButton color={KPI_ACCENT} startIcon={KICONS.add} label="New KPI" onPress={p.openCreateKpiMode} disabled={p.kpiLoading} />
            </View>
          </View>
          {p.kpiLoading ? (
            <Paper className="items-center justify-center gap-4 p-16">
              <ActivityIndicator size="large" color={KPI_ACCENT} />
              <Text className="text-[13px] font-semibold text-[#64748b]">Loading KPIs…</Text>
            </Paper>
          ) : p.kpis.length === 0 ? (
            <Paper className="items-center p-12">
              <Text className="text-center text-[14px] text-[#94a3b8]">
                No KPIs found. Click <Text className="font-bold">New KPI</Text> to add one.
              </Text>
            </Paper>
          ) : p.isMobile ? (
            p.viewingKpi ? p.kpiDetailPanel : p.kpiListPanel
          ) : (
            <View className="flex-row items-start gap-5">
              <View className="w-[340px]">{p.kpiListPanel}</View>
              <View className="min-w-0 flex-1">{p.viewingKpi ? p.kpiDetailPanel : p.emptyKpiDetailState}</View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
