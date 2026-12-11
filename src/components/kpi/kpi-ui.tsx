import type { ReactNode } from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Snackbar } from '@/components/document-space/doc-intel-ui';
import { AutocompleteField } from '@/components/ui/form-controls';
import { icon, type IconName } from '@/components/ui/icon';

import { BP_BORDER, allDepartmentsFirst, departmentLabel, type Department, type Severity } from './kpi-model';

export const KICONS = {
  back: icon('arrow.left', 'arrow_back'),
  add: icon('plus', 'add'),
  table: icon('tablecells', 'table_chart'),
  calculate: icon('plus.forwardslash.minus', 'calculate'),
  sparkles: icon('sparkles', 'auto_awesome'),
  functions: icon('function', 'functions'),
  download: icon('arrow.down.doc', 'file_download'),
  upload: icon('arrow.up.doc', 'upload_file'),
  search: icon('magnifyingglass', 'search'),
  target: icon('scope', 'track_changes'),
  edit: icon('pencil', 'edit'),
  delete: icon('trash', 'delete'),
  quote: icon('quote.opening', 'format_quote'),
  apartment: icon('building.2', 'apartment'),
  trendUp: icon('chart.line.uptrend.xyaxis', 'trending_up'),
  trendDown: icon('chart.line.downtrend.xyaxis', 'trending_down'),
  storage: icon('cylinder', 'storage'),
  close: icon('xmark', 'close'),
  filter: icon('line.3.horizontal.decrease.circle', 'filter_alt'),
  checkOn: icon('checkmark.square.fill', 'check_box'),
  checkOff: icon('square', 'check_box_outline_blank'),
};

export function KIcon({ name, size = 16, color }: { name: IconName; size?: number; color: string }) {
  return <SymbolView name={name} size={size} tintColor={color} />;
}

export function Paper({ children, style, className = '' }: { children: ReactNode; style?: ViewStyle; className?: string }) {
  return (
    <View
      className={`rounded-xl bg-white ${className}`}
      style={[{ borderWidth: 1.5, borderColor: BP_BORDER, boxShadow: '0 2px 12px #0a162808' }, style]}>
      {children}
    </View>
  );
}

export function FieldTitle({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ marginBottom: 6 }, style]}>
      <Text className="text-[12px] font-semibold uppercase text-[#64748b]" style={{ letterSpacing: 0.5 }}>
        {children}
      </Text>
    </View>
  );
}

export function InlineLink({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      className="mt-1.5 flex-row items-center gap-1 self-start hover:underline">
      <KIcon name={KICONS.add} size={14} color={color} />
      <Text className="text-[12.5px] font-semibold" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Pill({
  label,
  color,
  bg,
  border,
  bold,
  height = 22,
  fontSize = 11.5,
  iconName,
  mono,
}: {
  label: string;
  color: string;
  bg: string;
  border?: string;
  bold?: boolean;
  height?: number;
  fontSize?: number;
  iconName?: IconName;
  mono?: boolean;
}) {
  return (
    <View
      className="max-w-full flex-row items-center gap-1 self-start rounded-full"
      style={{ minHeight: height, paddingHorizontal: Math.max(8, Math.round(height * 0.4)), backgroundColor: bg, borderWidth: border ? 1 : 0, borderColor: border }}>
      {iconName && <KIcon name={iconName} size={12} color={color} />}
      <Text
        numberOfLines={1}
        className={`shrink ${bold ? 'font-bold' : 'font-medium'}`}
        style={{ color, fontSize, fontFamily: mono ? 'monospace' : undefined }}>
        {label}
      </Text>
    </View>
  );
}

export function ChipButton({
  label,
  color,
  bg,
  border,
  mono,
  onPress,
}: {
  label: string;
  color: string;
  bg: string;
  border?: string;
  mono?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="items-center justify-center rounded-full px-2.5 hover:opacity-80 active:opacity-70"
      style={{ minHeight: 26, minWidth: 32, backgroundColor: bg, borderWidth: border ? 1 : 0, borderColor: border }}>
      <Text className={mono ? 'font-extrabold' : 'font-bold'} style={{ color, fontSize: mono ? 11.5 : 11, fontFamily: mono ? 'monospace' : undefined }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function DetailSection({
  iconName,
  label,
  color,
  count,
  empty,
  children,
}: {
  iconName: IconName;
  label: string;
  color: string;
  count: string;
  empty?: string | false;
  children?: ReactNode;
}) {
  return (
    <View className="mb-4 rounded-[10px] p-3" style={{ backgroundColor: `${color}0A`, borderWidth: 1, borderColor: `${color}20` }}>
      <View className="mb-2 flex-row items-center gap-2">
        <View className="h-6 w-6 items-center justify-center rounded-md" style={{ backgroundColor: `${color}1A` }}>
          <KIcon name={iconName} size={14} color={color} />
        </View>
        <Text className="flex-1 text-[13px] font-bold text-[#16223f]">{label}</Text>
        <Pill label={count} color={color} bg={`${color}18`} bold height={20} fontSize={11} />
      </View>
      {empty ? <Text className="text-[12.5px] text-[#94a3b8]">{empty}</Text> : <View className="gap-1.5">{children}</View>}
    </View>
  );
}

export function DepartmentAutocomplete({
  departments,
  value,
  onChange,
  placeholder,
}: {
  departments: Department[];
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <AutocompleteField
      freeSolo
      title="Department"
      placeholder={placeholder}
      value={value}
      options={[...new Set(allDepartmentsFirst(departments).map(departmentLabel).filter(Boolean))]}
      onChange={onChange}
    />
  );
}

export function PageSnackbar({
  snackbar,
  onClose,
}: {
  snackbar: { open: boolean; message: string; severity: Severity };
  onClose: () => void;
}) {
  if (!snackbar.open) return null;
  return (
    <View pointerEvents="box-none" className="absolute bottom-4 left-0 right-0 items-center px-4">
      <View className="w-full max-w-[560px]">
        <Snackbar open={snackbar.open} message={snackbar.message} severity={snackbar.severity} autoHideDuration={4000} onClose={onClose} />
      </View>
    </View>
  );
}
