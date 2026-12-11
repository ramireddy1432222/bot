/**
 * Building blocks shared by the admin module pages (KPIs, Transaction Registers):
 * the searchable grouped list, the detail card and its tinted sections, and the
 * notice banner.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { AppButton, Card, TextField } from './form-controls';
import { icon, type IconName } from './icon';

const BORDER = '#e2e8f0';
const ERROR = '#d32f2f';
const SUCCESS = '#0d9488';
const CARD_SHADOW = '0 2px 12px #0a162808';

const ICONS = {
  back: icon('arrow.left', 'arrow_back'),
  search: icon('magnifyingglass', 'search'),
  info: icon('info.circle', 'info'),
  edit: icon('pencil', 'edit'),
  delete: icon('trash.fill', 'delete'),
};

/* ─── grouping ────────────────────────────────────────────────── */

/**
 * Filters items by a search text, then groups them by `groupOf` (A–Z),
 * keeping each group's original order. Empty group names become "General".
 */
export function groupAndFilter<T>(
  items: T[],
  search: string,
  groupOf: (item: T) => string,
  searchableText: (item: T) => string[],
): [string, T[]][] {
  const q = search.trim().toLowerCase();
  const matches = q ? items.filter((it) => searchableText(it).some((v) => v.toLowerCase().includes(q))) : items;
  const groups = new Map<string, T[]>();
  for (const it of matches) {
    const g = groupOf(it).trim() || 'General';
    groups.set(g, [...(groups.get(g) ?? []), it]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

/* ─── list panel ──────────────────────────────────────────────── */

/** White card with a search box on top and grouped rows below. */
export function ListPanel({
  search,
  onSearch,
  placeholder,
  groups,
  children,
}: {
  search: string;
  onSearch: (text: string) => void;
  placeholder: string;
  /** Number of groups being shown; 0 shows "No … match". */
  groups: number;
  children: ReactNode;
}) {
  return (
    <View
      className="overflow-hidden bg-white"
      style={{ borderRadius: 16, borderWidth: 1.5, borderColor: BORDER, boxShadow: CARD_SHADOW }}>
      <View style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: BORDER }}>
        <TextField
          filled
          startIcon={ICONS.search}
          placeholder={placeholder}
          value={search}
          onChangeText={onSearch}
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>
      {children}
      {!groups && (
        <Text className="text-center text-[#94a3b8]" style={{ fontSize: 13, padding: 24 }}>
          {search.trim() ? `Nothing matches “${search.trim()}”.` : 'Nothing here yet.'}
        </Text>
      )}
    </View>
  );
}

/** A grey uppercase heading followed by its rows. */
export function ListGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ paddingTop: 16, paddingBottom: 6 }}>
      <Text
        className="font-bold uppercase text-[#94a3b8]"
        style={{ fontSize: 12, letterSpacing: 1, paddingHorizontal: 18, marginBottom: 6 }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** One row: coloured icon square, bold title, grey subtitle. */
export function ListRow({
  iconName,
  accent,
  title,
  subtitle,
  active,
  onPress,
}: {
  iconName: IconName;
  accent: string;
  title: string;
  subtitle: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className="flex-row items-center hover:bg-[#f8fafc]"
      style={{ gap: 12, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: active ? '#f4f6fa' : undefined }}>
      <View
        className="items-center justify-center"
        style={{ width: 32, height: 32, borderRadius: 7, backgroundColor: accent }}>
        <SymbolView name={iconName} size={18} tintColor="#fff" />
      </View>
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-bold text-[#16223f]" style={{ fontSize: 15 }}>
          {title}
        </Text>
        <Text numberOfLines={1} className="text-[#94a3b8]" style={{ fontSize: 12.5, marginTop: 2 }}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

/* ─── detail card ─────────────────────────────────────────────── */

/**
 * The white detail card: back arrow (phones), icon + title, Edit / Delete,
 * then tags, a divider and the sections passed as children.
 */
export function DetailCard({
  iconName,
  accent,
  title,
  showBack,
  backLabel,
  onBack,
  onEdit,
  onDelete,
  tags,
  children,
}: {
  iconName: IconName;
  accent: string;
  title: string;
  showBack: boolean;
  backLabel: string;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  tags: ReactNode;
  children: ReactNode;
}) {
  return (
    <View
      className="bg-white"
      style={{ borderRadius: 16, borderWidth: 1.5, borderColor: BORDER, padding: 22, boxShadow: CARD_SHADOW }}>
      <View className="flex-row items-center" style={{ gap: 14 }}>
        {showBack && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            hitSlop={8}
            onPress={onBack}
            className="items-center justify-center rounded-full hover:bg-black/5"
            style={{ width: 32, height: 32, marginLeft: -6 }}>
            <SymbolView name={ICONS.back} size={20} tintColor="#64748b" />
          </Pressable>
        )}
        <View
          className="items-center justify-center"
          style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: accent }}>
          <SymbolView name={iconName} size={24} tintColor="#fff" />
        </View>
        <Text className="min-w-0 flex-1 font-extrabold text-[#16223f]" style={{ fontSize: 20, lineHeight: 26 }}>
          {title}
        </Text>
      </View>

      <View className="flex-row" style={{ gap: 10, marginTop: 18 }}>
        <AppButton label="Edit" variant="outlined" startIcon={ICONS.edit} onPress={onEdit} />
        <AppButton label="Delete" variant="outlined" color={ERROR} startIcon={ICONS.delete} onPress={onDelete} />
      </View>

      <View className="flex-row flex-wrap" style={{ gap: 10, marginTop: 18 }}>
        {tags}
      </View>

      <View style={{ height: 1, backgroundColor: BORDER, marginVertical: 22 }} />

      <View style={{ gap: 18 }}>{children}</View>
    </View>
  );
}

/** A rounded tag with an icon, e.g. the department or target direction. */
export function TagChip({
  iconName,
  label,
  color,
  backgroundColor,
}: {
  iconName: IconName;
  label: string;
  color: string;
  backgroundColor: string;
}) {
  return (
    <View className="flex-row items-center" style={{ gap: 6, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor }}>
      <SymbolView name={iconName} size={14} tintColor={color} />
      <Text className="font-medium" style={{ fontSize: 13.5, color }}>
        {label}
      </Text>
    </View>
  );
}

export type SectionTint = { accent: string; bg: string; border: string; iconBg: string; badgeBg: string };

export const TINTS = {
  grey: { accent: '#475569', bg: '#f7f7f8', border: '#e5e7eb', iconBg: '#e9eaee', badgeBg: '#e9eaee' },
  teal: { accent: '#0e7490', bg: '#f3f9fc', border: '#d9edf7', iconBg: '#dff0f7', badgeBg: '#dff0f7' },
  purple: { accent: '#7c3aed', bg: '#faf7fe', border: '#ece3fb', iconBg: '#efe6fd', badgeBg: '#efe6fd' },
} satisfies Record<string, SectionTint>;

/** One of the tinted cards inside a DetailCard (Description, Fields, Formula …). */
export function DetailSection({
  iconName,
  title,
  badge,
  tint,
  children,
}: {
  iconName: IconName;
  title: string;
  badge: string;
  tint: SectionTint;
  children: ReactNode;
}) {
  return (
    <View style={{ borderRadius: 12, borderWidth: 1.5, borderColor: tint.border, backgroundColor: tint.bg, padding: 14 }}>
      <View className="flex-row items-center" style={{ gap: 10, marginBottom: 10 }}>
        <View
          className="items-center justify-center"
          style={{ width: 26, height: 26, borderRadius: 6, backgroundColor: tint.iconBg }}>
          <SymbolView name={iconName} size={15} tintColor={tint.accent} />
        </View>
        <Text className="flex-1 font-bold text-[#16223f]" style={{ fontSize: 15 }}>
          {title}
        </Text>
        <View
          className="items-center justify-center"
          style={{ minWidth: 24, height: 24, paddingHorizontal: 8, borderRadius: 12, backgroundColor: tint.badgeBg }}>
          <Text className="font-bold" style={{ fontSize: 12, color: tint.accent }}>
            {badge}
          </Text>
        </View>
      </View>
      {children}
    </View>
  );
}

/** Grey "nothing here" text inside a DetailSection. */
export function EmptyText({ children }: { children: ReactNode }) {
  return (
    <Text className="text-[#94a3b8]" style={{ fontSize: 15 }}>
      {children}
    </Text>
  );
}

/** Shown beside the list (computers) when nothing is selected. */
export function EmptyDetail({ text }: { text: string }) {
  return (
    <Card className="items-center p-12">
      <SymbolView name={ICONS.info} size={28} tintColor="#94a3b8" />
      <Text className="mt-3 text-center text-[14px] text-[#94a3b8]">{text}</Text>
    </Card>
  );
}

/* ─── notices ─────────────────────────────────────────────────── */

export type Notice = { text: string; error?: boolean; ms?: number };

/** A short message at the top of the page that fades out on its own. */
export function useNotice(): [(n: Notice | null) => void, ReactNode] {
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), notice.ms ?? 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const banner = notice && (
    <View
      accessibilityLiveRegion="polite"
      className="mx-3 mt-3 rounded-lg px-4 py-2.5 sm:mx-6"
      style={{ backgroundColor: notice.error ? `${ERROR}14` : `${SUCCESS}18` }}>
      <Text className="text-[13px] font-semibold" style={{ color: notice.error ? ERROR : SUCCESS }}>
        {notice.text}
      </Text>
    </View>
  );

  return [setNotice, banner];
}

/**
 * Runs one file download / upload at a time (a second tap is ignored) and
 * turns a failure into an error notice.
 */
export function useFileTask(notify: (n: Notice) => void) {
  const running = useRef(false);
  return useCallback(
    async (failure: string, task: () => Promise<void>) => {
      if (running.current) return;
      running.current = true;
      try {
        await task();
      } catch (err) {
        console.error(err);
        const detail = err instanceof Error && err.message ? ` ${err.message}` : '';
        notify({ text: `${failure}${detail}`, error: true, ms: 6000 });
      } finally {
        running.current = false;
      }
    },
    [notify],
  );
}

/** "2 rows skipped: row 4 (KPI name is empty), row 7 (…)", listing at most three. */
export const describeSkipped = (skipped: { row: number; reason: string }[]) => {
  const shown = skipped
    .slice(0, 3)
    .map((s) => `row ${s.row} (${s.reason})`)
    .join(', ');
  const more = skipped.length > 3 ? ` and ${skipped.length - 3} more` : '';
  return `${skipped.length} row${skipped.length > 1 ? 's' : ''} skipped: ${shown}${more}.`;
};

/** True for a .csv / .txt file name. */
export const isCsvName = (name: string) => /\.(csv|txt)$/i.test(name);
