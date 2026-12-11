import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View, type TextInputKeyPressEvent } from 'react-native';

import { AppButton, TextField } from '@/components/ui/form-controls';
import { api, ApiRequestError } from '@/lib/api';
import { dropdownOptions, useLovLists, type LovList } from '@/lib/lov';

import type { FormulaField } from './formula-functions';
import { ChipButton, KIcon, KICONS } from './kpi-ui';

const MAX_DESCRIPTION = 1000;
const GENERATE_TIMEOUT_MS = 50000;

type AiField = { label: string; type: string; values?: { code: string; label: string }[] };
type Result =
  | { kind: 'ok' | 'failed'; explanation?: string; assumptions: string[]; attempts?: number; before: string | null }
  | { kind: 'question'; question: string }
  | { kind: 'error'; message: string };
type GenerateResponse = { formula?: string; ok?: boolean; explanation?: string; assumptions?: string[]; attempts?: number; question?: string };

const aiFields = (fields: FormulaField[], lovLists: Record<string, LovList>): AiField[] =>
  fields
    .filter((f) => String(f?.label || '').trim())
    .map((f) => {
      const values = f.type === 'Yes / No'
        ? ['Yes', 'No'].map((v) => ({ code: v, label: v }))
        : f.type === 'Dropdown'
          ? dropdownOptions(f, lovLists).map((o) => ({ code: String(o.value), label: String(o.label) }))
          : [];
      return { label: f.label.trim(), type: f.type || 'Text', ...(values.length && { values }) };
    });

function suggestions(fields: AiField[]) {
  const out = ['Number of entries this period'];
  const num = fields.find((f) => ['Number', 'Percentage (%)', 'Duration'].includes(f.type));
  if (num) out.push(`Total ${num.label}`, `Average ${num.label}`);
  const choice = fields.find((f) => f.type === 'Dropdown' && f.values?.length);
  if (choice?.values) out.push(`Percentage of entries where ${choice.label} is ${choice.values[0].label}`);
  return out;
}

const failureMessage = (err: unknown) => {
  const e = err as ApiRequestError;
  const message = (e?.response?.data as { message?: string } | undefined)?.message;
  return message
    || (e?.code === 'ECONNABORTED'
      ? 'The formula assistant took too long. Try again, or write the formula by hand.'
      : "Couldn't reach the formula assistant. You can still write the formula by hand.");
};

export default function FormulaAiPanel({
  fields,
  kpiName,
  targetType,
  allKpis,
  formula,
  onFormula,
  onEditManually,
}: {
  fields: FormulaField[];
  kpiName?: string;
  targetType: string;
  allKpis: { name: string; formula: string }[];
  formula: string;
  onFormula: (f: string) => void;
  onEditManually: () => void;
}) {
  const lovLists = useLovLists();
  const [description, setDescription] = useState('');
  const [buildOnCurrent, setBuildOnCurrent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => pending.current?.abort(), []);

  const registerFields = aiFields(fields, lovLists);
  const hasFormula = Boolean(formula.trim());
  const canGenerate = !busy && registerFields.length > 0 && Boolean(description.trim());

  const generate = async () => {
    if (!canGenerate) return;
    const controller = new AbortController();
    pending.current = controller;
    const before = formula;
    setBusy(true);
    setResult(null);
    try {
      const { data } = await api.request<GenerateResponse>({
        method: 'post',
        url: '/kpi/formula/generate',
        data: {
          description: description.trim(),
          kpiName: kpiName || 'KPI',
          targetType,
          fields: registerFields,
          kpis: allKpis,
          currentFormula: hasFormula && buildOnCurrent ? formula.trim() : undefined,
        },
        timeout: GENERATE_TIMEOUT_MS,
        signal: controller.signal,
      });
      if (data.formula) {
        onFormula(data.formula);
        setResult({
          kind: data.ok ? 'ok' : 'failed',
          explanation: data.explanation,
          assumptions: data.assumptions || [],
          attempts: data.attempts,
          before: before.trim() && before.trim() !== data.formula ? before : null,
        });
      } else {
        setResult({ kind: 'question', question: data.question || 'Describe the KPI in a little more detail.' });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setResult({ kind: 'error', message: failureMessage(err) });
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  };

  const undo = () => {
    if (result && 'before' in result && result.before !== null) onFormula(result.before);
    setResult(null);
  };

  const onKeyPress = (e: TextInputKeyPressEvent) => {
    const ev = e.nativeEvent as { key: string; ctrlKey?: boolean; metaKey?: boolean };
    if (Platform.OS === 'web' && ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) generate();
  };

  if (!registerFields.length) {
    return (
      <View className="rounded-lg bg-[#f8fafc] p-3" style={{ borderWidth: 1, borderColor: '#e2e8f0' }}>
        <Text className="text-[12.5px] text-[#475569]">
          Link a register with fields to this KPI to generate a formula. The AI writes formulas from the register&apos;s fields.
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-3.5">
      <View>
        <Text className="mb-1 text-[12px] font-bold text-[#0f172a]">Describe what you want to calculate:</Text>
        <TextField
          multiline
          rows={2}
          placeholder="e.g. Percentage of tasks completed on or before their due date"
          value={description}
          onChangeText={(t) => setDescription(t.slice(0, MAX_DESCRIPTION))}
          onKeyPress={onKeyPress}
        />
        <Text className="mt-0.5 text-right text-[11px] text-[#64748b]">
          {description.length > MAX_DESCRIPTION * 0.8 ? `${description.length}/${MAX_DESCRIPTION}` : ' '}
        </Text>
      </View>
      <View>
        <Text className="mb-1 text-[11px] font-bold text-[#64748b]">Or start from one of these:</Text>
        <View className="flex-row flex-wrap gap-1.5">
          {suggestions(registerFields).map((s) => (
            <ChipButton key={s} label={s} color="#334155" bg="#f8fafc" border="#e2e8f0" onPress={() => setDescription(s)} />
          ))}
        </View>
      </View>
      <View className="flex-row flex-wrap items-center gap-3">
        <View className="flex-row items-center gap-2">
          {busy && <ActivityIndicator size="small" color="#185FA5" />}
          <AppButton
            size="small"
            startIcon={busy ? undefined : KICONS.sparkles}
            label={busy ? 'Generating…' : 'Generate Formula with AI'}
            onPress={generate}
            disabled={!canGenerate}
          />
        </View>
        {hasFormula && (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: buildOnCurrent, disabled: busy }}
            disabled={busy}
            onPress={() => setBuildOnCurrent((v) => !v)}
            className="flex-row items-center gap-1.5">
            <KIcon name={buildOnCurrent ? KICONS.checkOn : KICONS.checkOff} size={18} color={buildOnCurrent ? '#185FA5' : '#64748b'} />
            <Text className="text-[11.5px] text-[#475569]">Change the current formula (untick to start over)</Text>
          </Pressable>
        )}
      </View>
      {busy && (
        <Text className="text-[11.5px] text-[#64748b]">
          Writing the formula and checking it against the register. This usually takes 5–20 seconds.
        </Text>
      )}
      {result?.kind === 'error' && <Text className="text-[12px] font-semibold text-[#b91c1c]">{result.message}</Text>}
      {result?.kind === 'question' && (
        <View className="rounded-lg bg-[#eff6ff] p-2.5" style={{ borderWidth: 1, borderColor: '#bfdbfe' }}>
          <Text className="text-[11.5px] font-bold text-[#1d4ed8]">The AI needs a little more detail</Text>
          <Text className="mt-0.5 text-[12px] text-[#1e3a8a]">{result.question}</Text>
          <Text className="mt-1 text-[11px] text-[#475569]">Add the answer to your description and generate again.</Text>
        </View>
      )}
      {(result?.kind === 'ok' || result?.kind === 'failed') && (
        <View
          className="rounded-lg p-2.5"
          style={result.kind === 'ok'
            ? { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0' }
            : { backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#fde68a' }}>
          {result.kind === 'failed' && (
            <Text className="mb-1 text-[11.5px] font-bold text-[#92400e]">
              The AI couldn&apos;t get this formula to pass the check. Fix it by hand, or reword the description and try again.
            </Text>
          )}
          {result.explanation ? (
            <Text className="text-[12px]" style={{ color: result.kind === 'ok' ? '#166534' : '#78350f' }}>
              {result.explanation}
            </Text>
          ) : null}
          {result.assumptions.length > 0 && (
            <View className="mt-1.5">
              <Text className="text-[11.5px] font-bold text-[#334155]">Check these assumptions:</Text>
              <View className="mt-0.5 pl-2">
                {result.assumptions.map((a, i) => (
                  <Text key={i} className="text-[11.5px] text-[#475569]">
                    {`• ${a}`}
                  </Text>
                ))}
              </View>
            </View>
          )}
          <View className="mt-1.5 flex-row gap-2">
            <AppButton variant="text" label="Edit by hand" onPress={onEditManually} />
            {result.before && <AppButton variant="text" color="#64748b" label="Undo" onPress={undo} />}
          </View>
        </View>
      )}
    </View>
  );
}
