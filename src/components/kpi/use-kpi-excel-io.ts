import type { Dispatch, RefObject, SetStateAction } from 'react';
import { Platform } from 'react-native';

import { api } from '@/lib/api';
import { pickFile, readFileBytes, saveBinaryFile } from '@/lib/file-transfer';
import { toTargetType, useTargetDirectionLabel } from '@/lib/lov';

import {
  FIELD_TYPES,
  formatFormulaString,
  isDescending,
  normalizeDept,
  parseFormulaToCalculation,
  styleHeaders,
  toDataTemplatePayload,
  toKpiTemplatePayload,
  uid,
  type DataTemplate,
  type Id,
  type KpiItem,
  type Severity,
} from './kpi-model';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const UPLOAD_TYPES = Platform.select({ web: ['.xlsx', '.xls'], default: [XLSX_MIME, 'application/vnd.ms-excel'] });

export default function useKpiExcelIO({
  kpis,
  setKpis,
  kpisRef,
  setLastUploadedKpiIds,
  dataTemplates,
  setDataTemplates,
  dataTemplatesRef,
  isAdmin,
  apiBase,
  showMsg,
  onSaved,
}: {
  kpis: KpiItem[];
  setKpis: Dispatch<SetStateAction<KpiItem[]>>;
  kpisRef: RefObject<KpiItem[]>;
  setLastUploadedKpiIds: (ids: Id[]) => void;
  dataTemplates: DataTemplate[];
  setDataTemplates: Dispatch<SetStateAction<DataTemplate[]>>;
  dataTemplatesRef: RefObject<DataTemplate[]>;
  isAdmin: boolean;
  apiBase: string;
  showMsg: (message: string, severity?: Severity) => void;
  onSaved?: () => void;
}) {
  const directionLabel = useTargetDirectionLabel();
  const parseGoalType = (raw: unknown) => {
    const text = String(raw || '').trim().toLowerCase();
    const code = toTargetType(text);
    if (code) return code;
    if (text === directionLabel('DESC').toLowerCase()) return 'DESC';
    if (text === directionLabel('ASC').toLowerCase()) return 'ASC';
    return text.includes('lower') || text.includes('desc') ? 'DESC' : 'ASC';
  };

  const handleKpisDownload = async () => {
    const XLSXStyle = await import('xlsx-js-style');
    const ws = XLSXStyle.utils.aoa_to_sheet([
      ['KPI Name', 'Department', 'Goal Type', 'KPI Description', 'Transaction Register Name', 'Formula'],
      ...kpis.map((k) => [k.name, k.department, directionLabel(isDescending(k)), k.description, k.dataTemplateName, k.formula || '']),
      ['e.g. API Integrations', 'Engineering', directionLabel('ASC'), 'Total API integrations per month', 'API Integration Log', '(Achieved / Target) * 100'],
    ]);
    ws['!cols'] = [{ wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 36 }, { wch: 26 }, { wch: 28 }];
    styleHeaders(XLSXStyle, ws, 6);
    const wb = XLSXStyle.utils.book_new();
    XLSXStyle.utils.book_append_sheet(wb, ws, 'KPIs');
    const buf: ArrayBuffer = XLSXStyle.write(wb, { bookType: 'xlsx', type: 'array' });
    await saveBinaryFile('kpis_template.xlsx', buf, {
      mimeType: Platform.OS === 'web' ? 'application/octet-stream' : XLSX_MIME,
      uti: 'org.openxmlformats.spreadsheetml.sheet',
    }).catch((err: unknown) => showMsg(err instanceof Error ? err.message : 'Failed to save the template.', 'error'));
  };

  const handleKpisUpload = async () => {
    const file = await pickFile(UPLOAD_TYPES);
    if (!file) return;
    const XLSX = await import('xlsx');
    try {
      const wb = XLSX.read(await readFileBytes(file), { type: 'array' });
      const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1 });
      if (rows.length < 2) { showMsg('No data rows found in the file', 'warning'); return; }
      const header = rows[0].map((h) => String(h).trim().toLowerCase());
      const nameIdx = header.findIndex((h) => h === 'kpi name');
      const deptIdx = header.findIndex((h) => h === 'department');
      const goalIdx = header.findIndex((h) => h === 'goal type' || h === 'target type' || h === 'trend');
      const descIdx = header.findIndex((h) => h === 'kpi description');
      const dtIdx = header.findIndex((h) => h === 'datatemplate name' || h === 'transcation register name' || h === 'transaction register name');
      const formulaIdx = header.findIndex((h) => h === 'formula' || h === 'kpi formula');
      if (nameIdx === -1) {
        showMsg('Column "KPI Name" not found in file.', 'error');
        return;
      }
      const parsed = rows.slice(1).filter((r) => r[nameIdx]).map((r) => {
        const form = formulaIdx !== -1 ? String(r[formulaIdx] || '').trim() : '';
        const { calculationType, calculationField } = parseFormulaToCalculation(form);
        const kName = String(r[nameIdx] || '').trim();
        const rawGoal = goalIdx !== -1 ? String(r[goalIdx] || '').trim().toLowerCase() : '';
        const targetType = rawGoal ? parseGoalType(rawGoal) : isDescending({ name: kName }) ? 'DESC' : 'ASC';
        return {
          name: kName,
          department: deptIdx !== -1 ? String(r[deptIdx] || '').trim() : '',
          targetType,
          rawGoal,
          description: descIdx !== -1 ? String(r[descIdx] || '').trim() : '',
          dataTemplateName: dtIdx !== -1 ? String(r[dtIdx] || '').trim() : '',
          formula: form,
          calculationType,
          calculationField,
        };
      }).filter((k) => !/^e\.g\./i.test(k.name));
      if (!parsed.length) { showMsg('No data rows found in the file', 'warning'); return; }

      const current = kpisRef.current || kpis;
      const norm = (s: unknown) => String(s || '').trim().toLowerCase();
      const keyOf = (name: unknown, dept: unknown) => `${norm(name)}|${normalizeDept(dept).toLowerCase()}`;
      const byKey = new Map<string, KpiItem>();
      const byName = new Map<string, KpiItem>();
      current.forEach((k) => {
        if (!byKey.has(keyOf(k.name, k.department))) byKey.set(keyOf(k.name, k.department), k);
        if (!byName.has(norm(k.name))) byName.set(norm(k.name), k);
      });
      const newKpis: KpiItem[] = [];
      const updates = new Map<KpiItem, Partial<KpiItem>>();
      const seen = new Set<string>();
      let unchanged = 0;
      parsed.forEach(({ rawGoal, ...row }) => {
        const key = keyOf(row.name, row.department);
        if (seen.has(key)) return;
        seen.add(key);
        const match = row.department ? byKey.get(key) : byName.get(norm(row.name));
        if (!match) {
          newKpis.push({ ...row, id: uid(), source: 'user' });
          return;
        }
        const changes: Partial<KpiItem> = {};
        if (rawGoal && row.targetType !== (toTargetType(match.targetType) || 'ASC')) changes.targetType = row.targetType;
        if (descIdx !== -1 && row.description !== String(match.description || '').trim()) changes.description = row.description;
        if (dtIdx !== -1 && row.dataTemplateName !== String(match.dataTemplateName || '').trim()) changes.dataTemplateName = row.dataTemplateName;
        if (formulaIdx !== -1 && row.formula !== formatFormulaString(match.formula).trim()) {
          Object.assign(changes, { formula: row.formula, calculationType: row.calculationType, calculationField: row.calculationField });
        }
        if (Object.keys(changes).length) updates.set(match, changes);
        else unchanged++;
      });
      if (!newKpis.length && !updates.size) {
        showMsg(`All ${unchanged} KPI${unchanged === 1 ? '' : 's'} in the file are already in the list — nothing to import`, 'info');
        return;
      }
      const next = [...current.map((k) => (updates.has(k) ? { ...k, ...updates.get(k) } : k)), ...newKpis];
      const summary = [
        newKpis.length && `added ${newKpis.length} new KPI${newKpis.length === 1 ? '' : 's'}`,
        updates.size && `updated ${updates.size}`,
        unchanged && `skipped ${unchanged} already in the list`,
      ].filter(Boolean).join(', ');
      const message = summary.charAt(0).toUpperCase() + summary.slice(1);
      setLastUploadedKpiIds(newKpis.map((k) => k.id));
      setKpis(next);
      if (isAdmin) {
        try {
          await api.request({ method: 'post', url: `${apiBase}/kpis-templates`, data: { kpis: toKpiTemplatePayload(next) } });
          showMsg(`${message} — saved`);
          if (onSaved) onSaved();
        } catch {
          showMsg(`${message}, but failed to sync with server.`, 'warning');
        }
      } else {
        showMsg(message);
      }
    } catch {
      showMsg('Failed to read Excel file', 'error');
    }
  };

  const handleDtDownload = async () => {
    const XLSXStyle = await import('xlsx-js-style');
    const ws = XLSXStyle.utils.aoa_to_sheet([
      ['Transcation Register Name', 'Department', 'Field Label', 'Field Type', 'Field Description'],
      ['API Integration Log', 'Engineering', 'API Count', 'Number', 'Total API integrations per month'],
    ]);
    ws['!cols'] = [{ wch: 24 }, { wch: 20 }, { wch: 24 }, { wch: 16 }, { wch: 36 }];
    styleHeaders(XLSXStyle, ws, 5);
    const wb = XLSXStyle.utils.book_new();
    XLSXStyle.utils.book_append_sheet(wb, ws, 'DataTemplates');
    const buf: ArrayBuffer = XLSXStyle.write(wb, { bookType: 'xlsx', type: 'array' });
    await saveBinaryFile('datatemplate_template.xlsx', buf, {
      mimeType: Platform.OS === 'web' ? 'application/octet-stream' : XLSX_MIME,
      uti: 'org.openxmlformats.spreadsheetml.sheet',
    }).catch((err: unknown) => showMsg(err instanceof Error ? err.message : 'Failed to save the template.', 'error'));
  };

  const handleDtUpload = async () => {
    const file = await pickFile(UPLOAD_TYPES);
    if (!file) return;
    const XLSX = await import('xlsx');
    try {
      const wb = XLSX.read(await readFileBytes(file), { type: 'array' });
      const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1 });
      if (rows.length < 2) { showMsg('No data rows found in the file', 'warning'); return; }
      const header = rows[0].map((h) => String(h).trim().toLowerCase());
      const nameIdx = header.findIndex((h) => h === 'datatemplate name' || h === 'transcation register name' || h === 'transaction register name');
      const deptIdx = header.findIndex((h) => h === 'department');
      const labelIdx = header.findIndex((h) => h === 'field label');
      const typeIdx = header.findIndex((h) => h === 'field type');
      const fdescIdx = header.findIndex((h) => h === 'field description');
      if (nameIdx === -1) {
        showMsg('Column "Transcation Register Name" not found in file.', 'error');
        return;
      }
      const existingNames = new Set(dataTemplates.map((d) => d.name?.trim()).filter(Boolean));
      const dtMap = new Map<string, DataTemplate>();
      let skippedDup = 0;
      rows.slice(1).filter((r) => r.some(Boolean)).forEach((r) => {
        const dtName = String(r[nameIdx] || '').trim();
        const dept = deptIdx !== -1 ? String(r[deptIdx] || '').trim() : '';
        const label = labelIdx !== -1 ? String(r[labelIdx] || '').trim() : '';
        const type = typeIdx !== -1 && FIELD_TYPES.includes(r[typeIdx] as string) ? String(r[typeIdx]) : 'Text';
        const desc = fdescIdx !== -1 ? String(r[fdescIdx] || '').trim() : '';
        if (!dtName) return;
        if (existingNames.has(dtName) && !dtMap.has(dtName)) { skippedDup++; return; }
        if (!dtMap.has(dtName)) dtMap.set(dtName, { id: uid(), name: dtName, department: dept, source: 'user', fields: [] });
        if (label) dtMap.get(dtName)?.fields.push({ id: uid(), label, type, description: desc });
      });
      const newDts = [...dtMap.values()];
      if (!newDts.length) {
        showMsg(skippedDup > 0 ? `All ${skippedDup} DataTemplate${skippedDup > 1 ? 's' : ''} in the file already exist` : 'No data rows found in the file', 'warning');
        return;
      }
      setDataTemplates((p) => [...p, ...newDts]);
      const plural = newDts.length > 1 ? 's' : '';
      const skipped = skippedDup > 0 ? `skipped ${skippedDup} duplicate${skippedDup > 1 ? 's' : ''} already in the list` : '';
      if (isAdmin || apiBase !== '/planet') {
        const combined = [...(dataTemplatesRef.current || dataTemplates), ...newDts];
        try {
          await api.request({ method: 'post', url: `${apiBase}/datatemplate-defs`, data: { dataTemplates: toDataTemplatePayload(combined) } });
          showMsg([`Imported and saved ${newDts.length} DataTemplate${plural}`, skipped].filter(Boolean).join(' — '), 'success');
          if (onSaved) onSaved();
        } catch {
          showMsg(`Imported ${newDts.length} DataTemplate${plural}, but failed to sync with server.`, 'warning');
        }
      } else {
        showMsg([`Imported ${newDts.length} DataTemplate${plural}`, skipped].filter(Boolean).join(' — '), 'success');
      }
    } catch {
      showMsg('Failed to read Excel file', 'error');
    }
  };

  return { handleKpisDownload, handleKpisUpload, handleDtDownload, handleDtUpload };
}
