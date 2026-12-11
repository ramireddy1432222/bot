import { useEffect, useRef, type ReactNode } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { icon, type IconName } from '@/components/ui/icon';

export const ICONS = {
  add: icon('plus', 'add'),
  close: icon('xmark', 'close'),
  download: icon('arrow.down.circle', 'download'),
  delete: icon('trash', 'delete'),
  eye: icon('eye', 'visibility'),
  makeActive: icon('arrow.triangle.2.circlepath', 'published_with_changes'),
  checkCircle: icon('checkmark.circle', 'check_circle'),
  error: icon('exclamationmark.circle', 'error'),
  warning: icon('exclamationmark.triangle', 'warning'),
  info: icon('info.circle', 'info'),
  help: icon('questionmark.circle', 'help'),
  lightbulb: icon('lightbulb', 'lightbulb'),
  doc: icon('doc.text', 'description'),
  factCheck: icon('checklist', 'fact_check'),
  back: icon('arrow.left', 'arrow_back'),
  expandMore: icon('chevron.down', 'expand_more'),
  expandLess: icon('chevron.up', 'expand_less'),
  lock: icon('lock', 'lock'),
  notes: icon('text.alignleft', 'notes'),
  table: icon('tablecells', 'table_chart'),
  groups: icon('person.3', 'groups'),
  draw: icon('signature', 'draw'),
  up: icon('arrow.up', 'arrow_upward'),
  down: icon('arrow.down', 'arrow_downward'),
  more: icon('chevron.right', 'chevron_right'),
};

export const BUTTON_COLORS = { primary: '#185FA5', error: '#d32f2f', success: '#2e7d32' };
export type ButtonColor = keyof typeof BUTTON_COLORS;

export function Icon({ name, size = 18, color }: { name: IconName; size?: number; color: string }) {
  return <SymbolView name={name} size={size} tintColor={color} />;
}

export function Skeleton({ width, height = 20, className = '' }: { width?: number | `${number}%`; height?: number; className?: string }) {
  return <View className={`my-1 rounded-md bg-slate-200/70 ${className}`} style={{ width, height }} />;
}

export type Severity = 'error' | 'warning' | 'success' | 'info';

const ALERT: Record<Severity, { text: string; bg: string; solid: string; name: IconName }> = {
  error: { text: '#5f2120', bg: '#fdeded', solid: '#d32f2f', name: ICONS.error },
  warning: { text: '#663c00', bg: '#fff4e5', solid: '#ed6c02', name: ICONS.warning },
  success: { text: '#1e4620', bg: '#edf7ed', solid: '#2e7d32', name: ICONS.checkCircle },
  info: { text: '#014361', bg: '#e5f6fd', solid: '#0288d1', name: ICONS.info },
};

export function Alert({
  severity = 'info',
  filled,
  action,
  onClose,
  children,
}: {
  severity?: Severity;
  filled?: boolean;
  action?: ReactNode;
  onClose?: () => void;
  children: ReactNode;
}) {
  const t = ALERT[severity];
  const fg = filled ? '#fff' : t.text;
  return (
    <View
      accessibilityRole="alert"
      className="flex-row items-center gap-3 rounded-lg px-4 py-2.5"
      style={{ backgroundColor: filled ? t.solid : t.bg }}>
      <Icon name={t.name} size={20} color={filled ? '#fff' : t.solid} />
      <Text className="min-w-0 flex-1 text-[14px] leading-5" style={{ color: fg }}>
        {children}
      </Text>
      {action}
      {onClose && (
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={onClose}>
          <Icon name={ICONS.close} size={16} color={fg} />
        </Pressable>
      )}
    </View>
  );
}

export function Snackbar({
  open,
  message,
  severity,
  autoHideDuration = 4000,
  onClose,
}: {
  open: boolean;
  message: string;
  severity?: Severity;
  autoHideDuration?: number;
  onClose: () => void;
}) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => close.current(), autoHideDuration);
    return () => clearTimeout(t);
  }, [open, message, autoHideDuration]);
  if (!open || !message) return null;
  if (severity) {
    return (
      <Alert severity={severity} filled onClose={onClose}>
        {message}
      </Alert>
    );
  }
  return (
    <View accessibilityLiveRegion="polite" className="self-center rounded-md bg-[#323232] px-4 py-3">
      <Text className="text-[14px] text-white">{message}</Text>
    </View>
  );
}

export function DialogFrame({
  open,
  onClose,
  maxWidth = 'xs',
  children,
}: {
  open: boolean;
  onClose?: () => void;
  maxWidth?: 'xs' | 'sm';
  children: ReactNode;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => onClose?.()}>
      <View className="flex-1 items-center justify-center px-5">
        <Pressable
          accessibilityLabel="Close"
          disabled={!onClose}
          onPress={onClose}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.4)' }}
        />
        <View
          className="max-h-[90%] w-full overflow-hidden rounded-2xl bg-white"
          style={{ maxWidth: maxWidth === 'sm' ? 600 : 444, boxShadow: '0 11px 15px rgba(0,0,0,.2)' }}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

export const DialogTitle = ({ children }: { children: ReactNode }) => (
  <Text className="px-6 pb-2 pt-5 text-[16px] font-bold text-[#16223f]">{children}</Text>
);

export const DialogContent = ({ children }: { children: ReactNode }) => <View className="px-6 py-2">{children}</View>;

export const DialogActions = ({ children }: { children: ReactNode }) => (
  <View className="flex-row flex-wrap items-center justify-end gap-2 px-6 pb-4 pt-3">{children}</View>
);
