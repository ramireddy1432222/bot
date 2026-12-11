import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View, type TextInputInstance } from 'react-native';

import { AppButton, SelectField } from '@/components/ui/form-controls';
import { api } from '@/lib/api';

import FormulaAiPanel from './formula-ai-panel';
import FormulaEditor, { FilterBuilder, placeCaret } from './formula-editor';
import type { FormulaField } from './formula-functions';
import type { DataTemplate } from './kpi-model';
import { ChipButton, KIcon, KICONS } from './kpi-ui';

const FUNCTION_CHIPS = new Set([
  'AVG()', 'SUM()', 'COUNT()', 'COUNTIF()', 'IF()', 'ROUND()', 'MIN()', 'MAX()', 'SAFE_DIV()', 'IN ()', 'DATEDIFF()',
  'WEIGHTED()', 'ACHIEVEMENT()', 'TIER_SCORE()', 'AT()', 'GROWTH()', 'ROLLING_AVG()',
  'MEDIAN()', 'PERCENTILE()', 'AVG_OVER()', 'RANK()',
]);
const OPERATOR_CHIPS = ['+', '-', '*', '/', '(', ')', '100', 'AVG()', 'SUM()', 'COUNT()', 'COUNTIF()', 'IF()', 'ROUND()', 'MIN()', 'MAX()', 'SAFE_DIV()'];
const CONDITION_CHIPS = ['WHERE', 'AND', 'OR', '=', '!=', '>=', '<=', 'IN ()', 'BETWEEN', 'CONTAINS', 'ANCHOR', 'DATEDIFF()', 'TODAY()'];
const SCORE_CHIPS = ['WEIGHTED()', 'ACHIEVEMENT()', 'TIER_SCORE()', 'AT()', 'PREV(1)', 'GROWTH()', 'ROLLING_AVG()'];
const TEAM_CHIPS = ['MEDIAN()', 'PERCENTILE()', 'AVG_OVER()', 'RANK()', 'Team', 'Department', 'Role', 'Organization'];
const METRIC_CHIPS = [
  { label: 'Target', bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
  { label: 'Required', bg: '#fefce8', color: '#854d0e', border: '#fde047' },
  { label: 'Acceptable', bg: '#f0fdf4', color: '#166534', border: '#bbf7d0' },
  { label: 'Total Rows', bg: '#f8fafc', color: '#334155', border: '#cbd5e1' },
];

type CheckIssue = { message: string; start: number; end: number };
type Check = { status: 'idle' | 'checking' | 'ok' | 'error'; errors: CheckIssue[]; warnings: { message: string }[]; info?: { valueType?: string } | null };
type ValidateResponse = { ok?: boolean; errors?: CheckIssue[]; warnings?: { message: string }[]; info?: { valueType?: string } | null };

const NO_CHECK: Check = { status: 'idle', errors: [], warnings: [] };

function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View>
      <View className="mb-1.5 flex-row flex-wrap items-center justify-between gap-2">
        <Text className="text-[11.5px] font-bold text-[#0f172a]">{title}</Text>
        {right}
      </View>
      <View className="flex-row flex-wrap gap-1">{children}</View>
    </View>
  );
}

export default function FormulaBuilderDialog({
  open,
  onClose,
  onApply,
  kpiName,
  targetType = 'ASC',
  allKpis = [],
  dataTemplate,
  dataTemplateName = '',
  allDataTemplates = [],
  initialFormula = '',
}: {
  open: boolean;
  onClose: () => void;
  onApply: (formula: string) => void;
  kpiName?: string;
  targetType?: string;
  allKpis?: { name: string; formula: string }[];
  dataTemplate?: DataTemplate;
  dataTemplateName?: string;
  allDataTemplates?: DataTemplate[];
  initialFormula?: string;
}) {
  const [tab, setTab] = useState(0);
  const [formula, setFormula] = useState(initialFormula || '');
  const formulaInputRef = useRef<TextInputInstance | null>(null);
  const lastCaretRef = useRef<{ formula: string; start: number; end: number } | null>(null);

  const clean = (s: unknown) => String(s || '').trim().toLowerCase().replace(/template|report|tracker|scorecard|log/gi, '').trim();
  const activeDt = dataTemplate || (dataTemplateName?.trim() ? allDataTemplates.find((dt) => {
    const a = clean(dt.name);
    const b = clean(dataTemplateName);
    return (a && b && (a === b || a.includes(b) || b.includes(a))) || dt.name?.trim().toLowerCase() === dataTemplateName.trim().toLowerCase();
  }) : undefined);
  const displayDtName = activeDt?.name || dataTemplateName || '';
  let fields: FormulaField[] = activeDt?.fields || [];
  if (fields.length === 0 && activeDt?.calculationField) {
    fields = [{ id: 'calc-f', label: activeDt.calculationField, type: 'Number' }];
  } else if (fields.length === 0 && displayDtName) {
    const baseField = displayDtName.replace(/template|report|tracker|scorecard|log/gi, '').trim() || displayDtName;
    fields = [{ id: 'base-f', label: baseField, type: 'Number' }];
  }
  const fieldsKey = activeDt?.fields?.length ? JSON.stringify(activeDt.fields.map((f) => ({ label: f.label, type: f.type }))) : '';
  const otherKpiNames = allKpis.map((k) => k.name).filter((n) => n && n.trim().toLowerCase() !== String(kpiName || '').trim().toLowerCase());
  const kpisKey = allKpis.length ? JSON.stringify(allKpis) : '';

  const text = formula.trim();
  const checkKey = open && text ? JSON.stringify([text, fieldsKey, kpisKey, kpiName || '']) : '';
  const [checked, setChecked] = useState<{ key: string; check: Check } | null>(null);
  const check: Check = !checkKey
    ? NO_CHECK
    : checked?.key === checkKey
      ? checked.check
      : { ...(checked?.check ?? NO_CHECK), status: 'checking' };

  useEffect(() => {
    if (!checkKey) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.request<ValidateResponse>({
          method: 'post',
          url: '/kpi/formula/validate',
          data: {
            formula: text,
            fields: fieldsKey ? JSON.parse(fieldsKey) : undefined,
            kpis: kpisKey ? JSON.parse(kpisKey) : undefined,
            kpiName: kpiName || undefined,
          },
        });
        if (!cancelled) {
          setChecked({ key: checkKey, check: { status: data.ok ? 'ok' : 'error', errors: data.errors || [], warnings: data.warnings || [], info: data.info || null } });
        }
      } catch {
        if (!cancelled) setChecked({ key: checkKey, check: NO_CHECK });
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [checkKey, text, fieldsKey, kpisKey, kpiName]);

  const firstError = check.status === 'error' ? check.errors.find((e) => e.start > 0 || e.end > 0) : null;
  const leadingSpace = formula.length - formula.trimStart().length;
  const errorSpot = firstError ? { start: firstError.start + leadingSpace, end: firstError.end + leadingSpace } : null;

  const insertAtCursor = (insert: string, { innerParen = false } = {}) => {
    const saved = lastCaretRef.current?.formula === formula ? lastCaretRef.current : null;
    const pos = saved ? saved.start : formula.length;
    const end = saved ? saved.end : formula.length;
    const before = formula.slice(0, pos);
    const after = formula.slice(end);
    const needsSpace = before && !/[\s(]$/.test(before) && !/^[\s)]/.test(insert);
    const insertText = needsSpace ? ` ${insert}` : insert;
    const next = before + insertText + after;
    setFormula(next);
    const caretPos = before.length + insertText.length - (innerParen ? 1 : 0);
    lastCaretRef.current = { formula: next, start: caretPos, end: caretPos };
    requestAnimationFrame(() => placeCaret(formulaInputRef.current, caretPos));
  };
  const handleInsertField = (fieldLabel: string) => insertAtCursor(`[${fieldLabel}]`);
  const handleInsertOperator = (op: string) => insertAtCursor(op, { innerParen: FUNCTION_CHIPS.has(op) });

  const checkMessages = check.status !== 'idle' && (
    <View className="mt-1.5 gap-0.5">
      {check.status === 'checking' && <Text className="text-[11.5px] text-[#64748b]">Checking formula…</Text>}
      {check.status === 'ok' && <Text className="text-[11.5px] font-bold text-[#166534]">Formula is valid</Text>}
      {check.status === 'ok' && check.info && (
        <Text className="text-[11.5px] text-[#475569]">
          {`Gives a ${check.info.valueType === 'percentage' ? 'percentage (capped at 100%)' : check.info.valueType === 'count' ? 'count' : 'number'}: milestones are scored one period at a time.`}
        </Text>
      )}
      {check.errors.map((e, i) => (
        <Text key={`e${i}`} className="text-[11.5px] font-semibold text-[#b91c1c]">{e.message}</Text>
      ))}
      {check.warnings.map((w, i) => (
        <Text key={`w${i}`} className="text-[11.5px] text-[#92400e]">{w.message}</Text>
      ))}
    </View>
  );

  const chips = (list: string[], color: string, bg: string) =>
    list.map((op) => <ChipButton key={op} label={op} mono color={color} bg={bg} onPress={() => handleInsertOperator(op)} />);

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center p-3 sm:p-6">
        <Pressable accessibilityLabel="Close" onPress={onClose} className="absolute inset-0 bg-black/40" />
        <View className="max-h-full w-full max-w-[900px] overflow-hidden rounded-[14px] bg-white p-2 shadow-menu">
          <View className="flex-row items-center justify-between px-4 pb-2 pt-3">
            <View className="min-w-0 flex-1 flex-row items-center gap-2">
              <View className="h-8 w-8 items-center justify-center rounded-lg bg-[#E6F1FB]">
                <KIcon name={KICONS.functions} size={20} color="#185FA5" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-[15px] font-extrabold text-[#0f172a]">KPI Formula Builder</Text>
                <Text numberOfLines={1} className="text-[11.5px] text-[#64748b]">
                  {kpiName ? `Formula for "${kpiName}"` : 'Configure KPI calculation formula'}
                </Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={onClose}>
              <KIcon name={KICONS.close} size={18} color="#94a3b8" />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-4 pb-2 pt-2">
            <View className="flex-row rounded-lg bg-[#f1f5f9] p-1">
              {[
                { label: 'Generate with AI', name: KICONS.sparkles },
                { label: 'Enter Manually', name: KICONS.calculate },
              ].map((t, i) => (
                <Pressable
                  key={t.label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === i }}
                  onPress={() => setTab(i)}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-md py-2"
                  style={tab === i ? { backgroundColor: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' } : undefined}>
                  <KIcon name={t.name} size={16} color={tab === i ? '#185FA5' : '#475569'} />
                  <Text className="text-[12.5px] font-bold" style={{ color: tab === i ? '#185FA5' : '#475569' }}>{t.label}</Text>
                </Pressable>
              ))}
            </View>

            <View className="gap-3.5" style={{ display: tab === 0 ? 'flex' : 'none' }}>
              <FormulaAiPanel
                fields={activeDt?.fields || []}
                kpiName={kpiName}
                targetType={targetType}
                allKpis={allKpis}
                formula={formula}
                onFormula={setFormula}
                onEditManually={() => setTab(1)}
              />
              {formula ? (
                <View>
                  <Text className="text-[13px] font-bold text-[#0C447C]" style={{ fontFamily: 'monospace' }}>{formula}</Text>
                  {checkMessages}
                </View>
              ) : null}
            </View>

            {tab === 1 && (
              <View className="gap-3.5">
                <Section
                  title={`Fields (${activeDt?.name ? `from "${activeDt.name}"` : 'Standard Metrics'}):`}
                  right={
                    <View className="min-w-[220px]">
                      <SelectField
                        title="Insert field"
                        placeholder="Select field to insert…"
                        value=""
                        options={fields.length > 0
                          ? fields.map((f) => ({ value: f.label, label: `${f.label} (${f.type || 'Text'})` }))
                          : ['Target', 'Required', 'Acceptable', 'Total Rows'].map((m) => ({ value: m, label: m }))}
                        onChange={(v) => {
                          if (v) handleInsertField(v);
                        }}
                      />
                    </View>
                  }>
                  {fields.map((f) => (
                    <ChipButton key={String(f.id ?? f.label)} label={f.label} color="#0C447C" bg="#E6F1FB" border="#b9d9f7" onPress={() => handleInsertField(f.label)} />
                  ))}
                  {METRIC_CHIPS.map((m) => (
                    <ChipButton key={m.label} label={m.label} color={m.color} bg={m.bg} border={m.border} onPress={() => handleInsertField(m.label)} />
                  ))}
                </Section>
                <Section title="Math Operators & Functions:">{chips(OPERATOR_CHIPS, '#1e293b', '#f1f5f9')}</Section>
                <Section title="Filters & Dates:">{chips(CONDITION_CHIPS, '#3730a3', '#eef2ff')}</Section>
                <Section
                  title="Scores & Periods:"
                  right={
                    otherKpiNames.length > 0 ? (
                      <View className="min-w-[220px]">
                        <SelectField
                          title="Insert another KPI's score"
                          placeholder="Insert another KPI's score…"
                          value=""
                          options={otherKpiNames.map((n) => ({ value: n, label: n }))}
                          onChange={(v) => {
                            if (v) insertAtCursor(`KPI_SCORE("${v}")`);
                          }}
                        />
                      </View>
                    ) : null
                  }>
                  {chips(SCORE_CHIPS, '#065f46', '#ecfdf5')}
                </Section>
                <Section title="Statistics & Team:">{chips(TEAM_CHIPS, '#86198f', '#fdf4ff')}</Section>
                <FilterBuilder fields={fields} onInsert={(t) => insertAtCursor(t)} />
                <View>
                  <Text className="mb-1 text-[11.5px] font-bold text-[#0f172a]">Formula Expression:</Text>
                  <FormulaEditor
                    value={formula}
                    onChange={setFormula}
                    inputRef={formulaInputRef}
                    onSelect={(sel) => {
                      lastCaretRef.current = { formula: sel.value, start: sel.start, end: sel.end };
                    }}
                    fields={fields}
                    kpiNames={otherKpiNames}
                    error={errorSpot}
                  />
                  {checkMessages}
                </View>
              </View>
            )}
          </ScrollView>

          <View className="flex-row justify-end gap-2 p-4 pt-2">
            <AppButton variant="text" color="#64748b" label="Cancel" onPress={onClose} />
            <AppButton label="Apply Formula" onPress={() => onApply(formula.trim())} disabled={check.status === 'error'} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
