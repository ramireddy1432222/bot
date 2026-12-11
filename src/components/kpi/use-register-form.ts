import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { router } from 'expo-router';

import { api, type QueryParams } from '@/lib/api';
import { navigateWithState } from '@/lib/nav-state';

import {
  filterAdminDts,
  groupByDepartment,
  KPI_MODULE,
  toDataTemplatePayload,
  uid,
  type DataTemplate,
  type Department,
  type Id,
  type KpiItem,
  type RegisterField,
  type Severity,
} from './kpi-model';

export type DtFormDraft = {
  kind: 'dtForm';
  isDtCreateMode: boolean;
  selectedDtId: Id | null;
  name: string;
  department: string;
  fields: RegisterField[];
};
export type PendingRegister = { draft: KpiItem; source: string };

const writeParams = (agentId?: string): QueryParams | undefined => (agentId ? { agentId } : undefined);

export default function useRegisterForm({
  apiBase,
  agentId,
  isAdmin,
  onSaved,
  showMsg,
  departments,
  dataTemplates,
  setDataTemplates,
  setKpis,
  closeKpiForm,
  loadKpiDraft,
  updateKpi,
  isAdminRegistersPage,
  singlePane,
  pageWidth,
  pageMode,
  createParam,
}: {
  apiBase: string;
  agentId?: string;
  isAdmin: boolean;
  onSaved?: () => void;
  showMsg: (message: string, severity?: Severity) => void;
  departments: Department[];
  dataTemplates: DataTemplate[];
  setDataTemplates: Dispatch<SetStateAction<DataTemplate[]>>;
  setKpis: Dispatch<SetStateAction<KpiItem[]>>;
  closeKpiForm: () => void;
  loadKpiDraft: (draft: Partial<KpiItem>, dataTemplateName?: string) => void;
  updateKpi: (id: Id, patch: Partial<KpiItem>) => void;
  isAdminRegistersPage: boolean;
  singlePane: boolean;
  pageWidth: number | null;
  pageMode?: string;
  createParam: boolean;
}) {
  const [viewingDtId, setViewingDtId] = useState<Id | null>(null);
  const [dtSearchQuery, setDtSearchQuery] = useState('');
  const [isDtCreateMode, setIsDtCreateMode] = useState(false);
  const [selectedDtId, setSelectedDtId] = useState<Id | null>(null);
  const [dtFormName, setDtFormName] = useState('');
  const [dtFormDepartment, setDtFormDepartment] = useState('');
  const [dtFormFields, setDtFormFields] = useState<RegisterField[]>([]);
  const [kpiDraftPendingRegister, setKpiDraftPendingRegister] = useState<PendingRegister | null>(null);
  const showDtForm = Boolean(isDtCreateMode || selectedDtId);

  const dataTemplatesRef = useRef(dataTemplates);
  useEffect(() => {
    dataTemplatesRef.current = dataTemplates;
  }, [dataTemplates]);

  const handleRedirectToAddRegister = useCallback((currentKpiDraft: KpiItem, source = 'modal') => {
    setKpiDraftPendingRegister({ draft: currentKpiDraft, source });
    closeKpiForm();
    setIsDtCreateMode(true);
    setSelectedDtId(null);
    setDtFormName('');
    setDtFormDepartment(currentKpiDraft?.department || departments[0]?.departmentName || departments[0]?.name || '');
    setDtFormFields([]);
  }, [departments, closeKpiForm]);

  const handleCancelDtFormAndReturnToKpi = useCallback(() => {
    const pending = kpiDraftPendingRegister;
    setIsDtCreateMode(false);
    setSelectedDtId(null);
    setDtFormName('');
    setDtFormDepartment('');
    setDtFormFields([]);
    setKpiDraftPendingRegister(null);
    if (!pending) return;
    if (pending.source === 'adminForm') loadKpiDraft(pending.draft);
  }, [kpiDraftPendingRegister, loadKpiDraft]);

  const resetDtForm = useCallback(() => {
    setIsDtCreateMode(false);
    setSelectedDtId(null);
    setDtFormName('');
    setDtFormDepartment('');
    setDtFormFields([]);
  }, []);

  const openCreateDtMode = useCallback(() => {
    setIsDtCreateMode(true);
    setSelectedDtId(null);
    setDtFormName('');
    setDtFormDepartment(departments[0]?.departmentName || departments[0]?.name || '');
    setDtFormFields([]);
  }, [departments]);

  const handleEditDtClick = useCallback((dt: DataTemplate) => {
    setIsDtCreateMode(false);
    setSelectedDtId(dt.id);
    setDtFormName(dt.name || '');
    setDtFormDepartment(dt.department || '');
    setDtFormFields(dt.fields && dt.fields.length > 0 ? dt.fields.map((f) => ({ ...f, id: f.id || uid() })) : []);
  }, []);

  const filteredAdminDts = useMemo(() => filterAdminDts(dataTemplates, dtSearchQuery), [dataTemplates, dtSearchQuery]);
  const groupedAdminDts = useMemo(() => groupByDepartment(filteredAdminDts), [filteredAdminDts]);
  const viewingDt = useMemo(() => dataTemplates.find((d) => d.id === viewingDtId) || null, [dataTemplates, viewingDtId]);

  if (isAdminRegistersPage && !viewingDtId && dataTemplates.length > 0 && pageWidth !== null && !singlePane) {
    setViewingDtId(dataTemplates[0].id);
  }

  useEffect(() => {
    if (!isAdminRegistersPage || !createParam) return undefined;
    let live = true;
    Promise.resolve().then(() => {
      if (!live) return;
      openCreateDtMode();
      if (!pageMode) router.setParams({ create: undefined, createRegister: undefined });
    });
    return () => {
      live = false;
    };
  }, [isAdminRegistersPage, createParam, pageMode, openCreateDtMode]);

  const restoreDraft = useCallback((draft: DtFormDraft, newDepartmentName?: string) => {
    setIsDtCreateMode(!!draft.isDtCreateMode);
    setSelectedDtId(draft.selectedDtId || null);
    setDtFormName(draft.name || '');
    setDtFormDepartment(newDepartmentName || draft.department || '');
    setDtFormFields(draft.fields || []);
  }, []);

  const saveDt = async (id: Id, patch: Partial<DataTemplate>) => {
    let listToSave: DataTemplate[] | undefined;
    setDataTemplates((prev) => {
      const exists = prev.some((item) => item.id === id);
      listToSave = exists
        ? prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
        : [{ id, name: '', department: '', fields: [], ...patch }, ...prev];
      return listToSave;
    });
    if (!listToSave) {
      const currentList = dataTemplatesRef.current || dataTemplates;
      const exists = currentList.some((item) => item.id === id);
      listToSave = exists
        ? currentList.map((item) => (item.id === id ? { ...item, ...patch } : item))
        : [{ id, name: '', department: '', fields: [], ...patch }, ...currentList];
    }
    const validRows = toDataTemplatePayload(listToSave);
    try {
      await api.request({ method: 'post', url: `${apiBase}/datatemplate-defs`, data: { dataTemplates: validRows }, params: writeParams(agentId) });
      showMsg('DataTemplate saved successfully!');
      if (onSaved) onSaved();
    } catch (err) {
      if (apiBase !== '/planet') {
        try {
          await api.request({ method: 'post', url: '/planet/datatemplate-defs', data: { dataTemplates: validRows } });
          showMsg('DataTemplate saved successfully!');
          if (onSaved) onSaved();
          return;
        } catch {}
      }
      console.error('Failed to save DataTemplate to server:', err);
      showMsg('Failed to save DataTemplate to server', 'error');
    }
  };

  const removeDt = async (id: Id) => {
    let removedName: string | undefined;
    let updated: DataTemplate[] | undefined;
    setDataTemplates((prev) => {
      removedName = prev.find((d) => d.id === id)?.name?.trim();
      updated = prev.filter((d) => d.id !== id);
      return updated;
    });
    if (removedName) {
      const name = removedName;
      setKpis((p) => p.map((k) => (k.dataTemplateName === name ? { ...k, dataTemplateName: '' } : k)));
    }
    if (!isAdmin && apiBase === '/planet') return;
    if (!updated) updated = (dataTemplatesRef.current || dataTemplates).filter((d) => d.id !== id);
    const validRows = toDataTemplatePayload(updated);
    try {
      await api.request({ method: 'post', url: `${apiBase}/datatemplate-defs`, data: { dataTemplates: validRows }, params: writeParams(agentId) });
      showMsg('DataTemplate deleted!');
      if (onSaved) onSaved();
    } catch {
      showMsg('Deleted locally, but failed to sync with server. It may reappear after refresh.', 'warning');
    }
  };

  const handleAddDtFormField = () => {
    setDtFormFields((prev) => [...prev, { id: uid(), label: '', type: 'Text', description: '', options: '' }]);
  };
  const handleUpdateDtFormField = (fid: Id | undefined, patch: Partial<RegisterField>) => {
    setDtFormFields((prev) => prev.map((f) => (f.id === fid ? { ...f, ...patch } : f)));
  };
  const handleRemoveDtFormField = (fid: Id | undefined) => {
    setDtFormFields((prev) => prev.filter((f) => f.id !== fid));
  };

  const handleSaveDtForm = async () => {
    const missing: string[] = [];
    if (!dtFormName?.trim()) missing.push('Register Name');
    if (!dtFormDepartment?.trim()) missing.push('Department');
    if (missing.length) {
      showMsg(`Please fill in: ${missing.join(', ')}`, 'warning');
      return;
    }
    const validFields = dtFormFields
      .filter((f) => f.label?.trim())
      .map(({ label, type, description, options, lovListId }) => ({
        label: label.trim(),
        type: type || 'Text',
        description: description?.trim() || '',
        options: options || '',
        lovListId,
      }));
    if (validFields.length === 0) {
      showMsg('Please add at least one field with a label', 'warning');
      return;
    }
    const patch = { name: dtFormName.trim(), department: dtFormDepartment.trim(), fields: validFields };
    const targetId = selectedDtId || uid();
    await saveDt(targetId, patch);
    if (kpiDraftPendingRegister) {
      const pending = kpiDraftPendingRegister;
      const newRegName = patch.name;
      const updatedKpiDraft = { ...pending.draft, dataTemplateName: newRegName };
      resetDtForm();
      setKpiDraftPendingRegister(null);
      if (pending.source === 'adminForm') {
        loadKpiDraft(updatedKpiDraft, newRegName);
      } else if (pending.source === 'inline') {
        if (pending.draft?.id) updateKpi(pending.draft.id, { dataTemplateName: newRegName });
      }
      showMsg(`Transaction Register "${newRegName}" created and linked to KPI!`, 'success');
      if (onSaved) onSaved();
      return;
    }
    resetDtForm();
    setViewingDtId(targetId);
  };

  const handleDeleteDt = async (id: Id) => {
    await removeDt(id);
    if (selectedDtId === id) resetDtForm();
    if (viewingDtId === id) {
      const remaining = dataTemplates.filter((d) => d.id !== id);
      setViewingDtId(remaining[0]?.id || null);
    }
  };

  const goCreateDepartmentFromRegister = () => {
    const draft: DtFormDraft = {
      kind: 'dtForm',
      isDtCreateMode,
      selectedDtId,
      name: dtFormName,
      department: dtFormDepartment,
      fields: dtFormFields,
    };
    navigateWithState('departments', { create: 'true' }, { returnTo: KPI_MODULE, prefillName: dtFormDepartment, draft });
  };

  return {
    dataTemplatesRef,
    viewingDtId,
    setViewingDtId,
    dtSearchQuery,
    setDtSearchQuery,
    groupedAdminDts,
    viewingDt,
    showDtForm,
    openCreateDtMode,
    handleEditDtClick,
    isDtCreateMode,
    selectedDtId,
    dtFormName,
    setDtFormName,
    dtFormDepartment,
    setDtFormDepartment,
    dtFormFields,
    kpiDraftPendingRegister,
    handleRedirectToAddRegister,
    handleCancelDtFormAndReturnToKpi,
    resetDtForm,
    restoreDraft,
    handleAddDtFormField,
    handleUpdateDtFormField,
    handleRemoveDtFormField,
    handleSaveDtForm,
    handleDeleteDt,
    goCreateDepartmentFromRegister,
  };
}
