import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputInstance, type TextInputKeyPressEvent } from 'react-native';

import { AppButton, SelectField, TextField } from '@/components/ui/form-controls';
import { useLovLists } from '@/lib/lov';

import { byLabel, enclosingFunction, fieldValues, FUNCTION_BY_NAME, suggestionsAt, type FormulaField, type Suggestion } from './formula-functions';
import { KIcon, KICONS } from './kpi-ui';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

export type Caret = { start: number; end: number };

type CaretTarget = { focus?: () => void; setSelection?: (a: number, b: number) => void; setSelectionRange?: (a: number, b: number) => void };

export function placeCaret(el: TextInputInstance | null, pos: number) {
  if (!el) return;
  const t = el as unknown as CaretTarget;
  t.focus?.();
  if (typeof t.setSelection === 'function') t.setSelection(pos, pos);
  else t.setSelectionRange?.(pos, pos);
}

export default function FormulaEditor({
  value,
  onChange,
  inputRef,
  onSelect,
  fields = [],
  kpiNames = [],
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  inputRef: RefObject<TextInputInstance | null>;
  onSelect?: (sel: Caret & { value: string }) => void;
  fields?: FormulaField[];
  kpiNames?: string[];
  error: { start: number; end: number } | null;
}) {
  const lovLists = useLovLists();
  const [caret, setCaret] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [dismissedAt, setDismissedAt] = useState<string | null>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const textRef = useRef(value);

  useEffect(() => {
    textRef.current = value;
  }, [value]);

  const suggestions = useMemo(
    () => (caret === null || dismissedAt === `${value}|${caret}` ? [] : suggestionsAt(value, caret, fields, kpiNames, lovLists)),
    [value, caret, fields, kpiNames, lovLists, dismissedAt],
  );
  const current = caret === null ? null : FUNCTION_BY_NAME[enclosingFunction(value.slice(0, caret)) || ''];

  const trackCaret = (sel: Caret, text: string) => {
    clearTimeout(blurTimerRef.current);
    setCaret(sel.start === sel.end ? sel.start : null);
    setActive(0);
    onSelect?.({ ...sel, value: text });
  };

  const accept = (s: Suggestion) => {
    const [from, to] = s.replace;
    const next = value.slice(0, from) + s.insert + value.slice(to);
    const pos = from + s.caret;
    textRef.current = next;
    onChange(next);
    setCaret(pos);
    onSelect?.({ start: pos, end: pos, value: next });
    requestAnimationFrame(() => placeCaret(inputRef.current, pos));
  };

  const onKeyPress = (e: TextInputKeyPressEvent) => {
    if (Platform.OS !== 'web' || !suggestions.length) return;
    const key = e.nativeEvent.key;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i + (key === 'ArrowDown' ? 1 : suggestions.length - 1)) % suggestions.length);
    } else if (key === 'Enter' || key === 'Tab') {
      e.preventDefault();
      accept(suggestions[Math.min(active, suggestions.length - 1)]);
    } else if (key === 'Escape') {
      e.stopPropagation();
      setDismissedAt(`${value}|${caret}`);
    }
  };

  const errStart = error ? Math.min(Math.max(error.start, 0), value.length) : -1;
  const errEnd = error ? Math.min(Math.max(error.end, errStart + 1), value.length) : -1;
  const lines = Math.min(Math.max(value.split('\n').length, 3), 10);

  return (
    <View>
      <View className="rounded-lg bg-white" style={{ borderWidth: 1.5, borderColor: error ? '#fca5a5' : '#cbd5e1' }}>
        <TextInput
          ref={inputRef}
          value={value}
          multiline
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={'e.g. COUNT(* WHERE [Status] = "Done") / COUNT(*) * 100   — type [ for fields'}
          placeholderTextColor="#94a3b8"
          textAlignVertical="top"
          onChangeText={(t) => {
            textRef.current = t;
            onChange(t);
          }}
          onSelectionChange={(e) => trackCaret(e.nativeEvent.selection, textRef.current)}
          onKeyPress={onKeyPress}
          onFocus={() => clearTimeout(blurTimerRef.current)}
          onBlur={() => {
            blurTimerRef.current = setTimeout(() => setCaret(null), 150);
          }}
          className="px-3 py-2 text-[13px] text-[#0f172a] web:outline-none"
          style={{ fontFamily: MONO, lineHeight: 20, minHeight: Math.max(66, lines * 20 + 16) }}
        />
      </View>
      {errStart >= 0 && (
        <Text className="mt-1 px-1 text-[12px] text-[#0f172a]" style={{ fontFamily: MONO }}>
          {value.slice(0, errStart)}
          <Text style={{ backgroundColor: '#fee2e2', color: '#b91c1c', textDecorationLine: 'underline', textDecorationColor: '#dc2626' }}>
            {value.slice(errStart, errEnd) || ' '}
          </Text>
          {value.slice(errEnd)}
        </Text>
      )}
      {suggestions.length > 0 && (
        <View className="mt-1 overflow-hidden rounded-lg bg-white" style={{ borderWidth: 1, borderColor: '#e2e8f0', boxShadow: '0 4px 14px rgba(15,23,42,.08)' }}>
          <ScrollView style={{ maxHeight: 300 }} keyboardShouldPersistTaps="always" nestedScrollEnabled>
            {suggestions.map((s, i) => (
              <Pressable
                key={`${s.label}-${i}`}
                onPress={() => accept(s)}
                onHoverIn={() => setActive(i)}
                className="flex-row items-baseline gap-2.5 px-2.5 py-1.5"
                style={{ backgroundColor: i === active ? '#EFF6FF' : 'transparent' }}>
                <Text className="text-[12.5px] font-bold text-[#0C447C]" style={{ fontFamily: MONO }}>
                  {s.label}
                </Text>
                <Text numberOfLines={1} className="min-w-0 flex-1 text-[11.5px] text-[#64748b]">
                  {s.detail}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <View className="flex-row items-center justify-between px-2.5 py-1" style={{ borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
            <Text className="text-[10.5px] text-[#94a3b8]">
              {Platform.OS === 'web' ? '↑ ↓ to choose · Enter or Tab to insert · Esc to close' : 'Tap a suggestion to insert'}
            </Text>
            {Platform.OS !== 'web' && (
              <Pressable accessibilityRole="button" accessibilityLabel="Close suggestions" hitSlop={8} onPress={() => setDismissedAt(`${value}|${caret}`)}>
                <KIcon name={KICONS.close} size={14} color="#94a3b8" />
              </Pressable>
            )}
          </View>
        </View>
      )}
      {!suggestions.length && current && (
        <Text className="mt-1 text-[11.5px] text-[#475569]">
          <Text className="font-bold text-[#0C447C]" style={{ fontFamily: MONO }}>
            {current.usage}
          </Text>
          {' — '}
          {current.about}
        </Text>
      )}
    </View>
  );
}

const OPERATORS = [
  { op: '=', label: 'is' },
  { op: '!=', label: 'is not' },
  { op: 'CONTAINS', label: 'contains', text: true },
  { op: '>', label: 'greater than', number: true },
  { op: '>=', label: 'at least', number: true },
  { op: '<', label: 'less than', number: true },
  { op: '<=', label: 'at most', number: true },
];
const NUMERIC_TYPES = ['Number', 'Percentage (%)', 'Duration'];
const isNumeric = (f?: FormulaField) => NUMERIC_TYPES.includes(String(f?.type));
const isDate = (f?: FormulaField) => f?.type === 'Date' || f?.type === 'Time';
const quote = (v: string) => `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

type Condition = { field: string; op: string; value: string };

function conditionText(cond: Condition, field?: FormulaField) {
  const value = String(cond.value ?? '').trim();
  if (!field || !value) return '';
  const written = /^\[[^\]]+\]$/.test(value) || (isNumeric(field) && Number.isFinite(Number(value))) ? value : quote(value);
  return `[${field.label}] ${cond.op} ${written}`;
}

export function FilterBuilder({ fields = [], onInsert }: { fields?: FormulaField[]; onInsert: (text: string) => void }) {
  const lovLists = useLovLists();
  const [open, setOpen] = useState(false);
  const [aggregate, setAggregate] = useState('COUNT');
  const [column, setColumn] = useState('');
  const [conditions, setConditions] = useState<Condition[]>([{ field: '', op: '=', value: '' }]);
  const numericFields = fields.filter(isNumeric);
  const setCondition = (i: number, patch: Partial<Condition>) => setConditions((list) => list.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const parts = conditions.map((c) => conditionText(c, byLabel(fields, c.field))).filter(Boolean);
  const target = aggregate === 'COUNT' ? '*' : column ? `[${column}]` : '';
  const formula = target ? `${aggregate}(${target}${parts.length ? ` WHERE ${parts.join(' AND ')}` : ''})` : '';

  if (!open) {
    return (
      <View className="self-start">
        <AppButton variant="text" startIcon={KICONS.filter} label="Build Forumla With Filter" onPress={() => setOpen(true)} />
      </View>
    );
  }
  return (
    <View className="gap-2 rounded-[10px] bg-[#f8fbff] p-2.5" style={{ borderWidth: 1, borderColor: '#dbeafe' }}>
      <View className="flex-row items-center justify-between">
        <Text className="text-[12px] font-extrabold text-[#0f172a]">Build Forumla With Filter</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={() => setOpen(false)}>
          <KIcon name={KICONS.close} size={15} color="#64748b" />
        </Pressable>
      </View>
      <View className="flex-row flex-wrap items-center gap-1.5">
        <View className="min-w-[150px] flex-1">
          <SelectField
            title="Aggregate"
            value={aggregate}
            options={[
              { value: 'COUNT', label: 'Count the entries' },
              { value: 'SUM', label: 'Add up a column' },
              { value: 'AVG', label: 'Average a column' },
            ]}
            onChange={setAggregate}
          />
        </View>
        {aggregate !== 'COUNT' && (
          <View className="min-w-[150px] flex-1">
            <SelectField
              title="Number column"
              placeholder="Number column…"
              value={column}
              options={numericFields.map((f) => ({ value: f.label, label: f.label }))}
              onChange={setColumn}
            />
          </View>
        )}
        <Text className="text-[12px] text-[#475569]">where</Text>
      </View>
      {conditions.map((c, i) => {
        const field = byLabel(fields, c.field);
        const values = fieldValues(field, lovLists);
        const ops = OPERATORS.filter((o) => (!o.number || isNumeric(field) || isDate(field)) && (!o.text || (!isNumeric(field) && !values.length)));
        return (
          <View key={i} className="flex-row flex-wrap items-center gap-1.5">
            {i > 0 && <Text className="text-[11.5px] font-bold text-[#185FA5]">AND</Text>}
            <View className="min-w-[140px] flex-1">
              <SelectField
                title="Column"
                placeholder="Column…"
                value={c.field}
                options={fields.map((f) => ({ value: f.label, label: f.label }))}
                onChange={(v) => setCondition(i, { field: v, op: '=', value: '' })}
              />
            </View>
            <View className="min-w-[110px]">
              <SelectField title="Condition" value={c.op} options={ops.map((o) => ({ value: o.op, label: o.label }))} onChange={(v) => setCondition(i, { op: v })} />
            </View>
            <View className="min-w-[130px] flex-1">
              {values.length ? (
                <SelectField
                  title="Value"
                  placeholder="Value…"
                  value={c.value}
                  options={values.map((v) => ({ value: v, label: v }))}
                  onChange={(v) => setCondition(i, { value: v })}
                />
              ) : (
                <TextField
                  value={c.value}
                  placeholder={isDate(field) ? 'YYYY-MM-DD or [Other date]' : 'Value'}
                  keyboardType={isNumeric(field) ? 'numeric' : 'default'}
                  autoCapitalize="none"
                  onChangeText={(v) => setCondition(i, { value: v })}
                />
              )}
            </View>
            {conditions.length > 1 && (
              <Pressable accessibilityRole="button" accessibilityLabel="Remove condition" hitSlop={8} onPress={() => setConditions((list) => list.filter((_, j) => j !== i))}>
                <KIcon name={KICONS.close} size={14} color="#64748b" />
              </Pressable>
            )}
          </View>
        );
      })}
      <View className="flex-row flex-wrap items-center gap-2">
        <AppButton
          variant="text"
          startIcon={KICONS.add}
          label="Add condition"
          onPress={() => setConditions((list) => [...list, { field: '', op: '=', value: '' }])}
        />
        <Text numberOfLines={1} className="min-w-0 flex-1 text-[12px]" style={{ fontFamily: MONO, color: formula ? '#0C447C' : '#94a3b8' }}>
          {formula || (aggregate === 'COUNT' ? '' : 'Choose a number column')}
        </Text>
        <AppButton size="small" label="Insert" disabled={!formula} onPress={() => onInsert(formula)} />
      </View>
    </View>
  );
}
