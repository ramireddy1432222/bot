import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';

import { useConfirm } from '@/components/ui/confirm-dialog';
import { api, type QueryParams } from '@/lib/api';
import { toIndicatorType, toTargetType } from '@/lib/lov';
import { clearNavState, navigateWithState, peekNavState } from '@/lib/nav-state';

import {
  buildTemplateLookup,
  filterAdminKpis,
  findTemplateByName,
  formatFormulaString,
  groupByDepartment,
  isDescending,
  KPI_MODULE,
  mapDtFromApi,
  mapKpiFromApi,
  parseFormulaToCalculation,
  toKpiTemplatePayload,
  uid,
  type ApiDataTemplate,
  type ApiKpi,
  type DataTemplate,
  type Department,
  type Id,
  type KpiItem,
  type Severity,
} from './kpi-model';
import useKpiExcelIO from './use-kpi-excel-io';
import type { FormulaModalState, KpiFormDraft, KpisPageProps, ReturnState } from './kpi-page-types';
import useRegisterForm, { type DtFormDraft } from './use-register-form';


const ADMIN_TWO_PANE_MIN_WIDTH = 840;
const scopeParams = (agentId?: string): QueryParams => (agentId ? { scope: 'mine', agentId } : { scope: 'mine' });
const writeParams = (agentId?: string): QueryParams | undefined => (agentId ? { agentId } : undefined);
const dataOf = <T,>(r: { data: unknown }) => (r.data as { data?: T } | null)?.data;

export default function useKpisPage({ apiBase = '/planet', onSaved, pageMode, agentId }: KpisPageProps, windowWidth: number) {
  const params = useLocalSearchParams<{ create?: string; createKpi?: string; createRegister?: string; register?: string; dept?: string; kpiId?: string; kpiName?: string }>();
  const isAdmin = Boolean(apiBase === '/admin' || pageMode === 'kpis' || pageMode === 'registers');
  const deptListPath = apiBase === '/admin' || isAdmin ? '/admin/tenant-departments' : '/planet/departments';
  const canCreateDepartment = apiBase === '/admin';
  const isAdminRegistersPage = Boolean(isAdmin && pageMode === 'registers');
  const isAdminKpisPage = Boolean(isAdmin && !isAdminRegistersPage && (pageMode === 'kpis' || !pageMode));

  const isMobile = windowWidth < 600;
  const [pageWidth, setPageWidth] = useState<number | null>(null);
  const singlePane = isMobile || (pageWidth !== null && pageWidth < ADMIN_TWO_PANE_MIN_WIDTH);

  const [viewingKpiId, setViewingKpiId] = useState<Id | null>(null);
  const [isKpiCreateMode, setIsKpiCreateMode] = useState(false);
  const [selectedKpiId, setSelectedKpiId] = useState<Id | null>(null);
  const [kpiSearchQuery, setKpiSearchQuery] = useState('');
  const [kpiFormName, setKpiFormName] = useState('');
  const [kpiFormDepartment, setKpiFormDepartment] = useState('');
  const [kpiFormTargetType, setKpiFormTargetType] = useState('ASC');
  const [kpiFormIndicatorType, setKpiFormIndicatorType] = useState('');
  const [kpiFormDescription, setKpiFormDescription] = useState('');
  const [kpiFormDataTemplateName, setKpiFormDataTemplateName] = useState('');
  const [kpiFormCalculationType, setKpiFormCalculationType] = useState('count_rows');
  const [kpiFormCalculationField, setKpiFormCalculationField] = useState('');
  const [kpiFormFormula, setKpiFormFormula] = useState('');
  const showKpiForm = Boolean(isKpiCreateMode || selectedKpiId);

  const [kpis, setKpis] = useState<KpiItem[]>([]);
  const [dataTemplates, setDataTemplates] = useState<DataTemplate[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [kpiLoading, setKpiLoading] = useState(true);
  const [, setLastUploadedKpiIds] = useState<Id[]>([]);
  const [dtLoading, setDtLoading] = useState(true);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: Severity }>({ open: false, message: '', severity: 'success' });
  const [askConfirm, confirmDialog] = useConfirm();
  const [formulaModal, setFormulaModal] = useState<FormulaModalState>({ open: false, kpiId: null, kpiName: '', dataTemplateName: '', initialFormula: '' });
  const [rolesReturnTo, setRolesReturnTo] = useState<string | null>(null);
  const [rolesDraft, setRolesDraft] = useState<{ department?: string } | null>(null);
  const [autoSelected, setAutoSelected] = useState(false);
  const createKpiParamHandledRef = useRef(false);

  const showMsg = useCallback((message: string, severity: Severity = 'success') => setSnackbar({ open: true, message, severity }), []);
  const closeSnackbar = useCallback(() => setSnackbar((p) => ({ ...p, open: false })), []);

  const openCreateKpiMode = useCallback(() => {
    setIsKpiCreateMode(true);
    setSelectedKpiId(null);
    setKpiFormName('');
    setKpiFormDepartment(departments[0]?.departmentName || departments[0]?.name || '');
    setKpiFormTargetType('ASC');
    setKpiFormIndicatorType('');
    setKpiFormDescription('');
    setKpiFormDataTemplateName('');
    setKpiFormCalculationType('count_rows');
    setKpiFormCalculationField('');
    setKpiFormFormula('');
  }, [departments]);

  const handleEditKpiClick = useCallback((k: KpiItem) => {
    setIsKpiCreateMode(false);
    setSelectedKpiId(k.id);
    setKpiFormName(k.name || '');
    setKpiFormDepartment(k.department || '');
    setKpiFormTargetType(isDescending(k) ? 'DESC' : 'ASC');
    setKpiFormIndicatorType(toIndicatorType(k.indicatorType) || '');
    setKpiFormDescription(k.description || k.templateDescription || '');
    setKpiFormDataTemplateName(k.dataTemplateName || k.templateName || '');
    const calc = parseFormulaToCalculation(k.formula);
    setKpiFormCalculationType(k.calculationType || calc.calculationType || 'count_rows');
    setKpiFormCalculationField(k.calculationField || calc.calculationField || '');
    setKpiFormFormula(k.formula || '');
  }, []);

  const resetKpiForm = useCallback(() => {
    setIsKpiCreateMode(false);
    setSelectedKpiId(null);
    setKpiFormName('');
    setKpiFormDepartment('');
    setKpiFormTargetType('ASC');
    setKpiFormIndicatorType('');
    setKpiFormDescription('');
    setKpiFormDataTemplateName('');
    setKpiFormCalculationType('count_rows');
    setKpiFormCalculationField('');
    setKpiFormFormula('');
  }, []);

  const closeKpiForm = useCallback(() => {
    setIsKpiCreateMode(false);
    setSelectedKpiId(null);
  }, []);

  const loadKpiDraft = useCallback((draft: Partial<KpiItem>, dataTemplateName?: string) => {
    setIsKpiCreateMode(!draft.id || !!draft.isNew);
    setSelectedKpiId(draft.id && !draft.isNew ? draft.id : null);
    setKpiFormName(draft.name || '');
    setKpiFormDepartment(draft.department || '');
    setKpiFormTargetType(toTargetType(draft.targetType) || 'ASC');
    setKpiFormIndicatorType(toIndicatorType(draft.indicatorType) || '');
    setKpiFormDescription(draft.description || '');
    setKpiFormDataTemplateName(dataTemplateName ?? (draft.dataTemplateName || ''));
    setKpiFormFormula(draft.formula || '');
  }, []);

  const cancelBackToRoles = useCallback(() => {
    if (rolesReturnTo) navigateWithState(rolesReturnTo, {}, { draft: rolesDraft });
  }, [rolesReturnTo, rolesDraft]);

  const returnToRolesWithKpi = useCallback((kpi: Partial<KpiItem>) => {
    if (rolesReturnTo) navigateWithState(rolesReturnTo, {}, { newKpi: { name: kpi.name, department: kpi.department || '' }, draft: rolesDraft });
  }, [rolesReturnTo, rolesDraft]);

  const handleOpenFormulaModal = (
    k: Partial<KpiItem> | null,
    dtNameOverride?: string,
    currentFormulaOverride?: string,
    onApplyCallback?: (formula: string) => void,
  ) => {
    setFormulaModal({
      open: true,
      kpiId: k?.id,
      kpiName: k?.name,
      targetType: isDescending(k || {}) ? 'DESC' : 'ASC',
      dataTemplateName: dtNameOverride || k?.dataTemplateName || '',
      initialFormula: formatFormulaString(currentFormulaOverride !== undefined ? currentFormulaOverride : k?.formula) || '',
      onApplyCallback,
    });
  };

  const mount = useRef({ openCreateKpiMode, showMsg, isAdminKpisPage, restoreDraft: (_d: DtFormDraft, _n?: string) => {} });

  useEffect(() => {
    let live = true;
    const load = () => {
      if (!live) return;
      setKpiLoading(true);
      setDtLoading(true);
      const returnState = peekNavState<ReturnState>(KPI_MODULE);
      if (returnState?.draft || returnState?.newDepartment) clearNavState(KPI_MODULE);
      const newDept = returnState?.newDepartment;
      const addNewDept = () => {
        if (newDept) setDepartments((prev) => (prev.some((d) => d._id === newDept._id) ? prev : [...prev, { _id: newDept._id, departmentName: newDept.departmentName }]));
      };
      if (returnState?.draft?.kind === 'kpiForm') {
        const draft = returnState.draft;
        addNewDept();
        setIsKpiCreateMode(!!draft.isKpiCreateMode);
        setSelectedKpiId(draft.selectedKpiId || null);
        setKpiFormName(draft.name || '');
        setKpiFormDepartment(newDept?.departmentName || draft.department || '');
        setKpiFormTargetType(toTargetType(draft.targetType) || 'ASC');
        setKpiFormIndicatorType(toIndicatorType(draft.indicatorType) || '');
        setKpiFormDescription(draft.description || '');
        setKpiFormDataTemplateName(draft.dataTemplateName || '');
        setKpiFormCalculationType(draft.calculationType || 'count_rows');
        setKpiFormCalculationField(draft.calculationField || '');
        setKpiFormFormula(draft.formula || '');
        if (draft.rolesReturnTo) {
          setRolesReturnTo(draft.rolesReturnTo);
          setRolesDraft(draft.rolesDraft || null);
        }
        if (newDept) mount.current.showMsg(`Department "${newDept.departmentName}" created and selected.`);
      }
      if (mount.current.isAdminKpisPage && returnState?.rolesReturnTo && !returnState?.draft) {
        setRolesReturnTo(returnState.rolesReturnTo);
        setRolesDraft(returnState.rolesDraft || null);
        setAutoSelected(true);
        mount.current.openCreateKpiMode();
        if (returnState.rolesDraft?.department) setKpiFormDepartment(returnState.rolesDraft.department);
      }
      if (returnState?.draft?.kind === 'dtForm') {
        addNewDept();
        mount.current.restoreDraft(returnState.draft, newDept?.departmentName);
        if (newDept) mount.current.showMsg(`Department "${newDept.departmentName}" created and selected.`);
      }

      api.request({ method: 'get', url: deptListPath, params: scopeParams(agentId) })
        .then((r) => setDepartments(Array.isArray(dataOf<Department[]>(r)) ? (dataOf<Department[]>(r) as Department[]) : []))
        .catch(() => {
          if (deptListPath !== '/planet/departments') {
            api.request({ method: 'get', url: '/planet/departments' })
              .then((r) => setDepartments(Array.isArray(dataOf<Department[]>(r)) ? (dataOf<Department[]>(r) as Department[]) : []))
              .catch(() => {});
          }
        });

      const parseKpis = (data: unknown) => {
        const saved = Array.isArray(data) ? (data as ApiKpi[]) : [];
        setKpis(saved.length > 0 ? saved.map((k) => mapKpiFromApi(k)) : []);
      };
      api.request({ method: 'get', url: `${apiBase}/kpis-templates`, params: scopeParams(agentId) })
        .then((r) => parseKpis(dataOf(r)))
        .catch((err) => {
          console.warn('Failed to fetch kpis-templates from', apiBase, err);
          if (apiBase !== '/planet') {
            return api.request({ method: 'get', url: '/planet/kpis-templates' })
              .then((r) => parseKpis(dataOf(r)))
              .catch(() => {});
          }
        })
        .finally(() => setKpiLoading(false));

      const parseDts = (data: unknown) => {
        const saved = Array.isArray(data) ? (data as ApiDataTemplate[]) : [];
        const base = saved.length > 0 ? saved.map((dt) => mapDtFromApi(dt)) : [];
        setDataTemplates((prev) => [...prev.filter((d) => d.isNew), ...base]);
      };
      api.request({ method: 'get', url: `${apiBase}/datatemplate-defs`, params: scopeParams(agentId) })
        .then((r) => parseDts(dataOf(r)))
        .catch(() => {
          if (apiBase !== '/planet') {
            return api.request({ method: 'get', url: '/planet/datatemplate-defs' })
              .then((r) => parseDts(dataOf(r)))
              .catch(() => {});
          }
        })
        .finally(() => setDtLoading(false));
    };
    Promise.resolve().then(load);
    return () => {
      live = false;
    };
  }, [apiBase, deptListPath, agentId]);

  const kpisRef = useRef(kpis);
  useEffect(() => {
    kpisRef.current = kpis;
  }, [kpis]);

  const updateKpi = (id: Id, patch: Partial<KpiItem>) => setKpis((p) => p.map((k) => (k.id === id ? { ...k, ...patch } : k)));

  const saveKpi = useCallback(async (id: Id, patch: Partial<KpiItem>) => {
    let listToSave: KpiItem[] | undefined;
    setKpis((prev) => {
      const exists = prev.some((item) => item.id === id);
      listToSave = exists ? prev.map((item) => (item.id === id ? { ...item, ...patch } : item)) : [{ id, name: '', ...patch }, ...prev];
      return listToSave;
    });
    if (!listToSave) {
      const currentList = kpisRef.current || kpis;
      const exists = currentList.some((item) => item.id === id);
      listToSave = exists ? currentList.map((item) => (item.id === id ? { ...item, ...patch } : item)) : [{ id, name: '', ...patch }, ...currentList];
    }
    kpisRef.current = listToSave;
    const validRows = toKpiTemplatePayload(listToSave);
    try {
      await api.request({ method: 'post', url: `${apiBase}/kpis-templates`, data: { kpis: validRows }, params: writeParams(agentId) });
      showMsg('KPI saved successfully!');
      if (onSaved) onSaved();
    } catch (err) {
      console.error('Failed to save KPI to server:', err);
      showMsg('Failed to save KPI to server', 'error');
      return false;
    }
    return true;
  }, [apiBase, kpis, showMsg, onSaved, agentId]);

  const removeKpi = async (id: Id) => {
    let updated: KpiItem[] | undefined;
    setKpis((prev) => {
      updated = prev.filter((k) => k.id !== id);
      return updated;
    });
    if (!updated) updated = (kpisRef.current || kpis).filter((k) => k.id !== id);
    const validRows = toKpiTemplatePayload(updated);
    try {
      await api.request({ method: 'post', url: `${apiBase}/kpis-templates`, data: { kpis: validRows }, params: writeParams(agentId) });
      showMsg('KPI deleted!');
      if (onSaved) onSaved();
    } catch {
      showMsg('Deleted locally, but failed to sync with server.', 'warning');
    }
  };

  const register = useRegisterForm({
    apiBase, agentId, isAdmin, onSaved, showMsg, departments, dataTemplates, setDataTemplates, setKpis,
    closeKpiForm,
    loadKpiDraft,
    updateKpi,
    isAdminRegistersPage,
    singlePane,
    pageWidth,
    pageMode,
    createParam: params.create === 'true' || params.createRegister === 'true',
  });

  useEffect(() => {
    mount.current = { openCreateKpiMode, showMsg, isAdminKpisPage, restoreDraft: register.restoreDraft };
  });

  const { handleKpisDownload, handleKpisUpload, handleDtDownload, handleDtUpload } = useKpiExcelIO({
    kpis, setKpis, kpisRef, setLastUploadedKpiIds, dataTemplates, setDataTemplates, dataTemplatesRef: register.dataTemplatesRef,
    isAdmin, apiBase, showMsg, onSaved,
  });

  const dataTemplateNames = [...new Set(dataTemplates.map((dt) => dt.name?.trim()).filter(Boolean))];
  const templateLookup = useMemo(() => buildTemplateLookup(dataTemplates), [dataTemplates]);
  const getTemplateByName = useCallback((name: unknown) => findTemplateByName(name, templateLookup, dataTemplates), [dataTemplates, templateLookup]);

  const filteredAdminKpis = useMemo(() => filterAdminKpis(kpis, kpiSearchQuery), [kpis, kpiSearchQuery]);
  const groupedAdminKpis = useMemo(() => groupByDepartment(filteredAdminKpis), [filteredAdminKpis]);
  const viewingKpi = useMemo(() => kpis.find((k) => k.id === viewingKpiId) || null, [kpis, viewingKpiId]);
  const viewingKpiRegister = useMemo(() => {
    if (!viewingKpi?.dataTemplateName) return null;
    return (dataTemplates || []).find((dt) => (dt.name || dt.templateName) === viewingKpi.dataTemplateName) || null;
  }, [dataTemplates, viewingKpi]);
  const selectedRegisterObj = useMemo(() => {
    if (!kpiFormDataTemplateName) return null;
    return (dataTemplates || []).find((dt) => (dt.name || dt.templateName) === kpiFormDataTemplateName) || null;
  }, [dataTemplates, kpiFormDataTemplateName]);
  const selectedRegisterFields = useMemo(() => selectedRegisterObj?.fields || [], [selectedRegisterObj]);

  if (isAdminKpisPage && !viewingKpiId && kpis.length > 0 && pageWidth !== null && !singlePane && !autoSelected) {
    setAutoSelected(true);
    setViewingKpiId(kpis[0].id);
  }

  useEffect(() => {
    if (!isAdminKpisPage) return undefined;
    let live = true;
    Promise.resolve().then(() => {
      if (!live) return;
      if (params.create === 'true' || params.createKpi === 'true') {
        if (!createKpiParamHandledRef.current) {
          createKpiParamHandledRef.current = true;
          openCreateKpiMode();
          if (params.register) setKpiFormDataTemplateName(params.register);
          if (params.dept) setKpiFormDepartment(params.dept);
        }
        if (!pageMode) router.setParams({ create: undefined, createKpi: undefined, register: undefined, dept: undefined });
      } else {
        createKpiParamHandledRef.current = false;
        if (params.kpiId || params.kpiName) {
          const match = kpis.find(
            (k) => (params.kpiId && String(k.id) === String(params.kpiId)) || (params.kpiName && k.name?.toLowerCase() === params.kpiName.toLowerCase()),
          );
          if (match) setViewingKpiId(match.id);
        }
      }
    });
    return () => {
      live = false;
    };
  }, [isAdminKpisPage, params.create, params.createKpi, params.register, params.dept, params.kpiId, params.kpiName, pageMode, openCreateKpiMode, kpis]);

  const handleCalcFieldChange = (newField: string) => {
    setKpiFormCalculationField(newField);
    if (kpiFormCalculationType === 'sum_field') setKpiFormFormula(newField ? `SUM([${newField}])` : '');
    else if (kpiFormCalculationType === 'average_field') setKpiFormFormula(newField ? `AVG([${newField}])` : '');
    else if (kpiFormCalculationType === 'count_distinct') setKpiFormFormula(newField ? `COUNT_DISTINCT([${newField}])` : '');
  };

  const handleRegisterChange = (newDtName: string) => {
    setKpiFormDataTemplateName(newDtName);
    const dt = (dataTemplates || []).find((d) => (d.name || d.templateName) === newDtName);
    const firstField = dt?.fields?.[0]?.label || dt?.fields?.[0]?.name || '';
    const fn = { sum_field: 'SUM', average_field: 'AVG', count_distinct: 'COUNT_DISTINCT' }[kpiFormCalculationType];
    if (fn) {
      setKpiFormCalculationField(firstField);
      setKpiFormFormula(firstField ? `${fn}([${firstField}])` : '');
    }
  };

  const handleSaveKpiForm = async () => {
    const missing: string[] = [];
    if (!kpiFormName?.trim()) missing.push('KPI Name');
    if (!kpiFormDepartment?.trim()) missing.push('Department');
    if (missing.length) {
      showMsg(`Please fill in: ${missing.join(', ')}`, 'warning');
      return;
    }
    let finalFormula = kpiFormFormula?.trim() || '';
    if (!finalFormula) {
      if (kpiFormCalculationType === 'sum_field' && kpiFormCalculationField) finalFormula = `SUM([${kpiFormCalculationField}])`;
      else if (kpiFormCalculationType === 'average_field' && kpiFormCalculationField) finalFormula = `AVG([${kpiFormCalculationField}])`;
      else if (kpiFormCalculationType === 'count_distinct' && kpiFormCalculationField) finalFormula = `COUNT_DISTINCT([${kpiFormCalculationField}])`;
    }
    const patch = {
      name: kpiFormName.trim(),
      department: kpiFormDepartment.trim(),
      targetType: toTargetType(kpiFormTargetType) || 'ASC',
      indicatorType: toIndicatorType(kpiFormIndicatorType) || '',
      description: kpiFormDescription?.trim() || '',
      dataTemplateName: kpiFormDataTemplateName?.trim() || '',
      calculationType: kpiFormCalculationType || 'count_rows',
      calculationField: kpiFormCalculationField?.trim() || '',
      formula: finalFormula,
    };
    const targetId = selectedKpiId || uid();
    const ok = await saveKpi(targetId, patch);
    if (ok && rolesReturnTo && isKpiCreateMode) {
      returnToRolesWithKpi(patch);
      return;
    }
    resetKpiForm();
    setViewingKpiId(targetId);
  };

  const handleDeleteKpi = async (id: Id) => {
    await removeKpi(id);
    if (selectedKpiId === id) resetKpiForm();
    if (viewingKpiId === id) setViewingKpiId(null);
  };

  const goCreateDepartmentFromKpi = () => {
    const draft: KpiFormDraft = {
      kind: 'kpiForm', isKpiCreateMode, selectedKpiId, name: kpiFormName, department: kpiFormDepartment,
      targetType: kpiFormTargetType, indicatorType: kpiFormIndicatorType, description: kpiFormDescription,
      dataTemplateName: kpiFormDataTemplateName, calculationType: kpiFormCalculationType,
      calculationField: kpiFormCalculationField, formula: kpiFormFormula, rolesReturnTo, rolesDraft,
    };
    navigateWithState('departments', { create: 'true' }, { returnTo: KPI_MODULE, prefillName: kpiFormDepartment, draft });
  };

  const applyFormula = async (newFormula: string) => {
    const cleanFormula = formatFormulaString(newFormula);
    const { calculationType, calculationField } = parseFormulaToCalculation(cleanFormula);
    const patch = { formula: cleanFormula, calculationType, calculationField };
    if (formulaModal.kpiId) updateKpi(formulaModal.kpiId, patch);
    if (typeof formulaModal.onApplyCallback === 'function') {
      formulaModal.onApplyCallback(cleanFormula);
      showMsg('Formula applied! Save changes to persist.');
    } else if (formulaModal.kpiId) {
      await saveKpi(formulaModal.kpiId, patch);
    }
    setFormulaModal({ open: false, kpiId: null, kpiName: '', dataTemplateName: '', initialFormula: '', onApplyCallback: null });
  };
  const closeFormulaModal = () => setFormulaModal({ open: false, kpiId: null, kpiName: '', dataTemplateName: '', initialFormula: '' });

  return {
    pageMode, isAdminKpisPage, singlePane, setPageWidth, canCreateDepartment,
    viewingKpiId, setViewingKpiId, kpiSearchQuery, setKpiSearchQuery, groupedAdminKpis, viewingKpi, viewingKpiRegister,
    showKpiForm, isKpiCreateMode, selectedKpiId, resetKpiForm, cancelBackToRoles, rolesReturnTo,
    kpiFormName, setKpiFormName, kpiFormDepartment, setKpiFormDepartment, kpiFormTargetType, setKpiFormTargetType,
    kpiFormIndicatorType, setKpiFormIndicatorType, kpiFormDescription, setKpiFormDescription,
    kpiFormDataTemplateName, kpiFormCalculationType, setKpiFormCalculationType, kpiFormCalculationField, setKpiFormCalculationField,
    kpiFormFormula, setKpiFormFormula, handleRegisterChange, handleCalcFieldChange, handleEditKpiClick, openCreateKpiMode,
    handleSaveKpiForm, handleDeleteKpi, goCreateDepartmentFromKpi, handleOpenFormulaModal,
    kpis, departments, dataTemplates, dataTemplateNames, kpiLoading, selectedRegisterObj, selectedRegisterFields,
    handleKpisDownload, handleKpisUpload, handleDtDownload, handleDtUpload, getTemplateByName, isAdminRegistersPage, dtLoading,
    snackbar, closeSnackbar, askConfirm, confirmDialog, formulaModal, applyFormula, closeFormulaModal, register,
  };
}
