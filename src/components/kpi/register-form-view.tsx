import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import ChoicesInput from '@/components/registers/choices-input';
import AiAssistTextField from '@/components/ui/ai-assist-text-field';
import type { AskConfirm } from '@/components/ui/confirm-dialog';
import { AppButton, SelectField, TextField, type SelectOption } from '@/components/ui/form-controls';
import { useLovLists } from '@/lib/lov';

import { FIELD_TYPES, type Department, type Id, type KpiItem, type RegisterField } from './kpi-model';
import { DepartmentAutocomplete, InlineLink, KIcon, KICONS, Pill } from './kpi-ui';

const PRIMARY = '#185FA5';
const CARD = { borderWidth: 1, borderColor: '#e2e8f0', boxShadow: '0 1px 4px rgba(16,32,64,0.04)' } as const;

function LovListSelect({ value, onChange }: { value?: string; onChange: (v: string | undefined) => void }) {
  const lists = Object.values(useLovLists());
  const byName = (a: { name?: string }, b: { name?: string }) => String(a.name).localeCompare(String(b.name));
  const standard = lists.filter((l) => l.source === 'planet').sort(byName);
  const own = lists.filter((l) => l.source === 'tenant').sort(byName);
  const missing = value && !lists.some((l) => l.listId === value);
  const options: SelectOption[] = [
    { value: '', label: 'Type the choices' },
    ...standard.map((l) => ({ value: l.listId, label: String(l.name), group: 'Standard lists' })),
    ...own.map((l) => ({ value: l.listId, label: String(l.name), group: 'Your lists' })),
    ...(missing ? [{ value: value as string, label: `${value} (not available)` }] : []),
  ];
  return <SelectField title="Options" value={value || ''} options={options} onChange={(v) => onChange(v || undefined)} />;
}

function Label({ children, required, small }: { children: ReactNode; required?: boolean; small?: boolean }) {
  return (
    <Text
      className={`${small ? 'mb-1 text-[11px] uppercase' : 'mb-1.5 text-[12px]'} font-bold text-[#475569]`}
      style={small ? { letterSpacing: 0.2 } : undefined}>
      {children}
      {required ? <Text className="text-[#ef4444]"> *</Text> : null}
    </Text>
  );
}

function HeaderIcon({ name, round }: { name: typeof KICONS.table; round?: boolean }) {
  return (
    <View className={`items-center justify-center bg-[#f0f7ff] ${round ? 'h-12 w-12 rounded-full' : 'h-7 w-7 rounded-md'}`}>
      <KIcon name={name} size={round ? 24 : 16} color={PRIMARY} />
    </View>
  );
}

export default function RegisterFormView({
  canCreateDepartment,
  isDtCreateMode,
  selectedDtId,
  dtFormName,
  setDtFormName,
  dtFormDepartment,
  setDtFormDepartment,
  dtFormFields,
  kpiDraftPendingRegister,
  departments,
  handleCancelDtFormAndReturnToKpi,
  askConfirm,
  resetDtForm,
  handleAddDtFormField,
  handleUpdateDtFormField,
  handleRemoveDtFormField,
  handleSaveDtForm,
  handleDeleteDt,
  goCreateDepartmentFromRegister,
}: {
  canCreateDepartment: boolean;
  isDtCreateMode: boolean;
  selectedDtId: Id | null;
  dtFormName: string;
  setDtFormName: (v: string) => void;
  dtFormDepartment: string;
  setDtFormDepartment: (v: string) => void;
  dtFormFields: RegisterField[];
  kpiDraftPendingRegister: { draft: KpiItem; source: string } | null;
  departments: Department[];
  handleCancelDtFormAndReturnToKpi: () => void;
  askConfirm: AskConfirm;
  resetDtForm: () => void;
  handleAddDtFormField: () => void;
  handleUpdateDtFormField: (fid: Id | undefined, patch: Partial<RegisterField>) => void;
  handleRemoveDtFormField: (fid: Id | undefined) => void;
  handleSaveDtForm: () => Promise<void>;
  handleDeleteDt: (id: Id) => Promise<void>;
  goCreateDepartmentFromRegister: () => void;
}) {
  const goBack = kpiDraftPendingRegister ? handleCancelDtFormAndReturnToKpi : resetDtForm;
  const linkedChip = <Pill label="Linked to KPI" color={PRIMARY} bg="#f0f7ff" border="#bfdbfe" bold fontSize={11} />;
  const subtitle = kpiDraftPendingRegister
    ? ''
    : isDtCreateMode
      ? 'Define register basics and configure data field columns for tracking.'
      : 'Update register details, and add or modify field columns.';

  return (
    <View className="w-full max-w-[1200px] self-center">
      <View className="mb-5 gap-3 rounded-xl bg-white p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5" style={CARD}>
        <View className="flex-row items-center justify-between gap-2">
          <Pressable
            accessibilityRole="button"
            onPress={goBack}
            className="flex-row items-center gap-1.5 self-start rounded-lg bg-[#f8fafc] px-2.5 py-1 hover:border-[#185FA5]"
            style={{ borderWidth: 1, borderColor: '#cbd5e1' }}>
            <KIcon name={KICONS.back} size={16} color="#475569" />
            <Text className="text-[12px] font-semibold text-[#475569]">
              {kpiDraftPendingRegister ? `Back to KPI (${kpiDraftPendingRegister.draft?.name || 'Draft'})` : 'Back to Registers'}
            </Text>
          </Pressable>
          {kpiDraftPendingRegister && <View className="sm:hidden">{linkedChip}</View>}
        </View>
        <View className="hidden h-7 w-px bg-[#e2e8f0] sm:flex" />
        <View className="min-w-0 flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-[16px] font-extrabold text-[#0f172a] sm:text-[18px]">
              {kpiDraftPendingRegister || isDtCreateMode ? 'Create New Transaction Register' : 'Edit Transaction Register'}
            </Text>
            {kpiDraftPendingRegister && <View className="hidden sm:flex">{linkedChip}</View>}
          </View>
          {subtitle ? <Text className="mt-1 text-[12px] leading-[17px] text-[#64748b] sm:text-[13px]">{subtitle}</Text> : null}
        </View>
      </View>

      <View className="gap-5 md:flex-row md:items-start">
        <View className="w-full md:w-[360px]">
          <View className="rounded-xl bg-white p-5" style={CARD}>
            <View className="mb-5 flex-row items-center gap-2 pb-3" style={{ borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
              <HeaderIcon name={KICONS.storage} />
              <Text className="text-[12.5px] font-bold uppercase text-[#0f172a]" style={{ letterSpacing: 0.5 }}>
                Register Basics
              </Text>
            </View>
            <View className="mb-5">
              <Label required>Register Name</Label>
              <TextField
                autoFocus
                placeholder="e.g. Innovation Register, Bug Tracker, Sales Ledger"
                value={dtFormName}
                onChangeText={setDtFormName}
              />
            </View>
            <View>
              <Label required>Department</Label>
              <DepartmentAutocomplete departments={departments} value={dtFormDepartment} onChange={setDtFormDepartment} placeholder="Select department" />
              {canCreateDepartment && (
                <InlineLink label="Don't see your department? Create one" color={PRIMARY} onPress={goCreateDepartmentFromRegister} />
              )}
            </View>
          </View>
        </View>

        <View className="w-full min-w-0 md:flex-1">
          <View className="rounded-xl bg-white p-5" style={CARD}>
            <View className="mb-1.5 flex-row flex-wrap items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <HeaderIcon name={KICONS.table} />
                <Text className="text-[15px] font-bold text-[#0f172a]">Register Fields</Text>
                <Pill
                  label={`${dtFormFields.length} ${dtFormFields.length === 1 ? 'field' : 'fields'}`}
                  color={PRIMARY}
                  bg="#f0f7ff"
                  border="#bfdbfe"
                  bold
                />
              </View>
              {dtFormFields.length > 0 && (
                <AppButton size="small" variant="outlined" startIcon={KICONS.add} label="Add Field" onPress={handleAddDtFormField} />
              )}
            </View>
            <Text className="mb-5 text-[12.5px] text-[#64748b]">Define the data columns recorded in each row of this transaction register.</Text>

            {dtFormFields.length === 0 ? (
              <View className="items-center gap-3 rounded-[10px] bg-[#f8fafd] px-6 py-10" style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: '#cbd5e1' }}>
                <HeaderIcon name={KICONS.table} round />
                <View className="items-center">
                  <Text className="mb-1 text-[14px] font-bold text-[#1e293b]">No fields added yet</Text>
                  <Text className="max-w-[360px] text-center text-[12.5px] text-[#64748b]">
                    Add at least one field column (such as Status, Date, Amount, or Notes) to capture transaction entries.
                  </Text>
                </View>
                <AppButton size="small" elevated startIcon={KICONS.add} label="Add First Field" onPress={handleAddDtFormField} />
              </View>
            ) : (
              <View className="gap-2.5">
                {dtFormFields.map((field, index) => (
                  <View
                    key={String(field.id ?? index)}
                    className="gap-3 rounded-lg bg-[#f8fafc] p-3.5 sm:flex-row sm:items-center"
                    style={{ borderWidth: 1, borderColor: '#e2e8f0' }}>
                    <View className="h-6 w-6 items-center justify-center rounded-full bg-[#e2e8f0]">
                      <Text className="text-[11px] font-bold text-[#475569]">{index + 1}</Text>
                    </View>
                    <View className="sm:flex-[1.2]">
                      <Label small required>Field Label</Label>
                      <TextField
                        placeholder="e.g. Project Name, Status, Amount"
                        value={field.label}
                        onChangeText={(v) => handleUpdateDtFormField(field.id, { label: v })}
                      />
                    </View>
                    <View className="sm:flex-1">
                      <Label small>Data Type</Label>
                      <SelectField
                        title="Data Type"
                        value={field.type || 'Text'}
                        options={FIELD_TYPES.map((t) => ({ value: t, label: t }))}
                        onChange={(v) => handleUpdateDtFormField(field.id, { type: v })}
                      />
                    </View>
                    {field.type === 'Dropdown' && (
                      <View className="sm:flex-[1.2]">
                        <Label small>Options</Label>
                        <View className={field.lovListId ? '' : 'mb-1.5'}>
                          <LovListSelect value={field.lovListId} onChange={(next) => handleUpdateDtFormField(field.id, { lovListId: next })} />
                        </View>
                        {!field.lovListId && (
                          <>
                            <ChoicesInput
                              placeholder={field.options ? '' : 'Type a choice, press Enter'}
                              value={field.options ? field.options.split(',').map((s) => s.trim()).filter(Boolean) : []}
                              onChange={(newValue) =>
                                handleUpdateDtFormField(field.id, {
                                  options: newValue.map((v) => String(v).trim()).filter(Boolean).join(', '),
                                })
                              }
                            />
                            <Text className="mt-0.5 text-[10px] text-[#64748b]">Press Enter to add each choice</Text>
                          </>
                        )}
                      </View>
                    )}
                    <View className="sm:flex-[1.5]">
                      <Label small>Description (Optional)</Label>
                      <AiAssistTextField
                        multiline
                        rows={1}
                        fieldType="form_help"
                        fieldLabel="Field description"
                        context={{ Field: field.label, 'Field type': field.type, 'Transaction register': dtFormName }}
                        subjectKey="Field"
                        placeholder="Short description..."
                        value={field.description || ''}
                        onChangeText={(v) => handleUpdateDtFormField(field.id, { description: v })}
                      />
                    </View>
                    <View className="flex-row items-center justify-end sm:pt-4">
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Remove field"
                        onPress={() => handleRemoveDtFormField(field.id)}
                        className="h-8 w-8 items-center justify-center rounded-md hover:bg-[#fef2f2]">
                        <KIcon name={KICONS.delete} size={17} color="#94a3b8" />
                      </Pressable>
                    </View>
                  </View>
                ))}
                <View className="pt-2">
                  <View className="self-start">
                    <AppButton size="small" variant="outlined" startIcon={KICONS.add} label="Add Another Field" onPress={handleAddDtFormField} />
                  </View>
                </View>
              </View>
            )}
          </View>
        </View>
      </View>

      <View className="mt-5 gap-4 rounded-xl bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6" style={CARD}>
        <View className="flex-1 flex-row items-center gap-2">
          <View className="h-2 w-2 rounded-full bg-[#185FA5]" />
          <Text className="flex-1 text-[12.5px] text-[#64748b]">
            {kpiDraftPendingRegister
              ? 'Creating this register will automatically return you to your KPI with this register selected.'
              : 'Transaction registers store structured row entries used to calculate team and organizational KPIs.'}
          </Text>
        </View>
        <View className="flex-col-reverse gap-2.5 sm:flex-row">
          {!isDtCreateMode && !kpiDraftPendingRegister && (
            <AppButton
              size="small"
              variant="outlined"
              color="#d32f2f"
              label="Delete Register"
              onPress={() =>
                askConfirm(
                  'Delete Transaction Register?',
                  'Are you sure you want to delete this transaction register?',
                  () => handleDeleteDt(selectedDtId as Id),
                  'Delete',
                  'error',
                )
              }
            />
          )}
          <AppButton size="small" variant="outlined" color="#475569" label={kpiDraftPendingRegister ? 'Cancel & Return to KPI' : 'Cancel'} onPress={goBack} />
          <AppButton
            size="small"
            elevated
            label={kpiDraftPendingRegister ? 'Create & Link to KPI' : isDtCreateMode ? 'Create Register' : 'Save Register'}
            onPress={() => {
              if (kpiDraftPendingRegister) {
                handleSaveDtForm();
              } else {
                askConfirm(
                  isDtCreateMode ? 'Create Register?' : 'Save Register?',
                  isDtCreateMode ? 'Are you sure you want to create this transaction register?' : 'Are you sure you want to save changes to this register?',
                  handleSaveDtForm,
                  isDtCreateMode ? 'Create' : 'Save',
                  'primary',
                );
              }
            }}
          />
        </View>
      </View>
    </View>
  );
}
