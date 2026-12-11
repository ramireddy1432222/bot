/**
 * Small React Native stand-ins for the MUI controls the web screens use:
 * TextField, Select, Autocomplete, Chip, Button and Paper.
 */
import { useMemo, useState, type ReactNode } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SymbolView } from 'expo-symbols';

import { icon, type IconName } from './icon';

const PRIMARY = '#185FA5';
const BORDER = '#cbd5e1';
const CARD_BORDER = '#e2e8f0';
const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

const ICONS = {
  chevronDown: icon('chevron.down', 'keyboard_arrow_down'),
  check: icon('checkmark', 'check'),
  close: icon('xmark', 'close'),
  search: icon('magnifyingglass', 'search'),
  add: icon('plus', 'add'),
};

/* ─── Paper ───────────────────────────────────────────────────── */
export function Card({ children, className = '', style }: { children: ReactNode; className?: string; style?: ViewStyle }) {
  return (
    <View
      className={`rounded-xl border-[1.5px] bg-white p-5 ${className}`}
      style={[{ borderColor: CARD_BORDER, boxShadow: '0 2px 12px #0a162808' }, style]}>
      {children}
    </View>
  );
}

/* ─── Field label ─────────────────────────────────────────────── */
export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <Text
      className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#64748b]"
      style={{ marginBottom: 8 }}>
      {children}
    </Text>
  );
}

/* ─── TextField ───────────────────────────────────────────────── */
export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  startIcon?: IconName;
  startIconColor?: string;
  /** Monospace text, for formulas. */
  mono?: boolean;
  /** Light grey background instead of white. */
  filled?: boolean;
  /** Visible rows for a multiline field. */
  rows?: number;
  /** Room kept free on the right, e.g. for a button laid over the field. */
  endPadding?: number;
};

export function TextField({
  startIcon,
  startIconColor = '#64748b',
  mono,
  filled,
  rows = 3,
  endPadding = 0,
  multiline,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      className={`flex-row gap-2 rounded-lg border px-3 ${multiline ? 'items-start py-2' : 'h-10 items-center'}`}
      style={{
        borderColor: focused ? PRIMARY : BORDER,
        backgroundColor: filled ? '#f8fafc' : '#fff',
        paddingRight: 12 + endPadding,
      }}>
      {startIcon && <SymbolView name={startIcon} size={16} tintColor={startIconColor} />}
      <TextInput
        {...rest}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        placeholderTextColor="#94a3b8"
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className="flex-1 self-stretch text-[14px] text-[#0f172a] web:outline-none"
        style={[
          multiline ? { minHeight: rows * 20 } : null,
          mono ? { fontFamily: MONO, fontSize: 13 } : null,
        ]}
      />
    </View>
  );
}

/* ─── Option sheet (shared by Select and Autocomplete) ────────── */
function OptionSheet({
  title,
  onClose,
  children,
  search,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  search?: ReactNode;
}) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center px-5">
        <Pressable accessibilityLabel="Close" onPress={onClose} className="absolute inset-0 bg-black/40" />
        <View className="max-h-[75%] w-full max-w-[440px] overflow-hidden rounded-2xl bg-white shadow-menu">
          <View className="flex-row items-center justify-between px-4 pb-2 pt-4">
            <Text className="text-[16px] font-bold text-[#16223f]">{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              className="h-8 w-8 items-center justify-center rounded-full hover:bg-black/5">
              <SymbolView name={ICONS.close} size={16} tintColor="#64748b" />
            </Pressable>
          </View>
          {search}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="pb-2">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function OptionRow({
  label,
  selected,
  disabled,
  iconName,
  hint,
  onPress,
}: {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  iconName?: IconName;
  /** Small grey text on the right, e.g. "6 choices". */
  hint?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className="flex-row items-center gap-3 px-4 py-3 hover:bg-black/5"
      style={selected ? { backgroundColor: `${PRIMARY}14` } : undefined}>
      {iconName && <SymbolView name={iconName} size={16} tintColor={PRIMARY} />}
      <Text
        className={`flex-1 text-[14px] ${selected ? 'font-bold' : ''} ${disabled ? 'text-[#94a3b8]' : 'text-[#1f2937]'}`}>
        {label}
      </Text>
      {hint ? <Text className="text-[12px] text-[#94a3b8]">{hint}</Text> : null}
      {selected && <SymbolView name={ICONS.check} size={16} tintColor={PRIMARY} />}
    </Pressable>
  );
}

/** The closed look shared by Select and Autocomplete. */
function PickerField({
  text,
  placeholder,
  onPress,
  onClear,
  accessibilityLabel,
}: {
  text: string;
  placeholder: string;
  onPress: () => void;
  onClear?: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="h-10 flex-row items-center gap-2 rounded-lg border bg-white px-3 hover:border-[#378ADD]"
      style={{ borderColor: BORDER }}>
      <Text numberOfLines={1} className={`flex-1 text-[14px] ${text ? 'text-[#0f172a]' : 'text-[#94a3b8]'}`}>
        {text || placeholder}
      </Text>
      {onClear && text ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear"
          hitSlop={8}
          onPress={onClear}
          className="h-6 w-6 items-center justify-center rounded-full hover:bg-black/5">
          <SymbolView name={ICONS.close} size={14} tintColor="#64748b" />
        </Pressable>
      ) : null}
      <SymbolView name={ICONS.chevronDown} size={18} tintColor="#64748b" />
    </Pressable>
  );
}

/* ─── Select ──────────────────────────────────────────────────── */
export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
  /** Options with the same group are listed under that heading (keep them together). */
  group?: string;
  hint?: string;
};

export function SelectField({
  value,
  options,
  onChange,
  placeholder = 'Select…',
  title,
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  /** Heading of the option list. */
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);

  return (
    <>
      <PickerField
        text={current?.label ?? ''}
        placeholder={placeholder}
        accessibilityLabel={title}
        onPress={() => setOpen(true)}
      />
      {open && (
        <OptionSheet title={title} onClose={() => setOpen(false)}>
          {options.map((o, i) => (
            <View key={o.value || o.label}>
              {o.group && o.group !== options[i - 1]?.group ? (
                <Text
                  accessibilityRole="header"
                  className="px-4 pb-1 text-[11.5px] font-bold uppercase text-[#64748b]"
                  style={{ paddingTop: i ? 14 : 6, letterSpacing: 0.4 }}>
                  {o.group}
                </Text>
              ) : null}
              <OptionRow
                label={o.label}
                hint={o.hint}
                disabled={o.disabled}
                selected={o.value === value}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
              />
            </View>
          ))}
        </OptionSheet>
      )}
    </>
  );
}

/* ─── Autocomplete ────────────────────────────────────────────── */
export function AutocompleteField({
  value,
  options,
  onChange,
  placeholder = 'Search or select',
  title,
  freeSolo,
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  title: string;
  /** Also accept a value that isn't in the list, like MUI's `freeSolo`. */
  freeSolo?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const q = query.trim();
  const matches = useMemo(
    () => (q ? options.filter((o) => o.toLowerCase().includes(q.toLowerCase())) : options),
    [options, q],
  );
  const offerTyped = freeSolo && q !== '' && !options.some((o) => o.toLowerCase() === q.toLowerCase());

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <>
      <PickerField
        text={value}
        placeholder={placeholder}
        accessibilityLabel={title}
        onPress={() => {
          setQuery('');
          setOpen(true);
        }}
        onClear={() => onChange('')}
      />
      {open && (
        <OptionSheet
          title={title}
          onClose={() => setOpen(false)}
          search={
            <View className="px-4 pb-2">
              <TextField
                autoFocus
                startIcon={ICONS.search}
                placeholder={placeholder}
                value={query}
                onChangeText={setQuery}
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (offerTyped) pick(q);
                  else if (matches.length === 1) pick(matches[0]);
                }}
              />
            </View>
          }>
          {offerTyped && <OptionRow iconName={ICONS.add} label={`Use “${q}”`} onPress={() => pick(q)} />}
          {matches.map((o) => (
            <OptionRow key={o} label={o} selected={o === value} onPress={() => pick(o)} />
          ))}
          {!matches.length && !offerTyped && (
            <Text className="px-4 py-3 text-[13px] text-[#94a3b8]">No options</Text>
          )}
        </OptionSheet>
      )}
    </>
  );
}

/* ─── Chip ────────────────────────────────────────────────────── */
export function Chip({
  label,
  color = '#334155',
  backgroundColor = '#e2e8f0',
  borderColor,
  bold,
  height = 500,
  fontSize = 11.5,
}: {
  label: string;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  bold?: boolean;
  height?: number;
  fontSize?: number;
}) {
  return (
    <View
      className="items-center justify-center rounded-full"
      style={{
        height,
        paddingHorizontal: Math.round(height * 0.45),
        backgroundColor,
        borderColor,
        borderWidth: borderColor ? 1 : 0,
      }}>
      <Text numberOfLines={1} className={bold ? 'font-bold' : 'font-medium'} style={{ color, fontSize }}>
        {label}
      </Text>
    </View>
  );
}

/* ─── Button ──────────────────────────────────────────────────── */
export function AppButton({
  label,
  onPress,
  variant = 'contained',
  color = PRIMARY,
  startIcon,
  size = 'medium',
  disabled,
  loading,
  loadingLabel,
  elevated,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'contained' | 'outlined' | 'text';
  color?: string;
  startIcon?: IconName;
  size?: 'small' | 'medium';
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  /** A soft coloured shadow under the button, for the main action on a page. */
  elevated?: boolean;
}) {
  const contained = variant === 'contained';
  const textColor = contained ? '#fff' : color;
  const height = variant === 'text' ? undefined : size === 'small' ? 32 : 40;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      className="flex-row items-center justify-center gap-1.5 rounded-lg hover:opacity-90 active:opacity-80"
      style={{
        height,
        paddingHorizontal: variant === 'text' ? 6 : size === 'small' ? 12 : 16,
        paddingVertical: variant === 'text' ? 4 : 0,
        backgroundColor: contained ? color : variant === 'outlined' ? '#fff' : 'transparent',
        borderWidth: variant === 'outlined' ? 1 : 0,
        borderColor: `${color}80`,
        opacity: disabled ? 0.5 : 1,
        ...(elevated ? { boxShadow: `0 4px 10px ${color}55` } : null),
      }}>
      {startIcon && <SymbolView name={startIcon} size={size === 'small' ? 15 : 17} tintColor={textColor} />}
      <Text
        numberOfLines={1}
        className="shrink font-bold"
        style={{ color: textColor, fontSize: size === 'small' || variant === 'text' ? 12.5 : 14 }}>
        {loading ? (loadingLabel ?? 'Please wait…') : label}
      </Text>
    </Pressable>
  );
}
