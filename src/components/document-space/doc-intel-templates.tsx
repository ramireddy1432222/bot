import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Raw } from '@/lib/doc-intel/api';

import { C, INVITATION_STATUS, SECTION_TYPES, StatusChip, type Failure } from './doc-intel-shared';
import { ICONS, Icon } from './doc-intel-ui';

let keySeq = 0;
const nextKey = () => `k${++keySeq}`;

export const isSpot = (item: Raw | null | undefined) => item?.kind === 'spot';
export const isSignature = (item: Raw | null | undefined) => item?.kind === 'signature';

export type DraftItem = Raw & { _key: string };
export type Draft = { settings: Raw; items: DraftItem[] };

const slotFromServer = (s: Raw) => ({
  slotId: s.slotId || '',
  stepId: s.stepId || null,
  label: s.label || '',
  showName: s.showName !== false,
  _key: s.slotId || nextKey(),
});

export const keyFromLabel = (label: unknown) => {
  const k = String(label || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return /^[0-9]/.test(k) ? `f_${k}` : k;
};

const blankFromServer = (b: Raw) => ({
  key: b.key || '',
  label: b.label || '',
  kind: b.kind || 'text',
  options: Array.isArray(b.options) ? [...b.options] : [],
  required: !!b.required,
  _keyEdited: !!b.key && b.key !== keyFromLabel(b.label),
});

const itemFromServer = (it: Raw): DraftItem => {
  if (isSpot(it)) return { ...it, required: !!it.required, _key: it.spotId || nextKey() };
  if (isSignature(it)) {
    return {
      kind: 'signature',
      signatureId: it.signatureId || '',
      slots: ((it.slots as Raw[]) || []).map(slotFromServer),
      layout: it.layout === 'stacked' ? 'stacked' : 'side_by_side',
      align: it.align === 'right' ? 'right' : 'left',
      labelPosition: it.labelPosition === 'above' ? 'above' : 'below',
      companyLine: it.companyLine !== false,
      _key: it.signatureId || nextKey(),
    };
  }
  return {
    kind: 'section',
    sectionId: it.sectionId,
    title: it.title || '',
    type: it.type,
    guidance: it.guidance || '',
    required: it.type === 'locked' ? true : !!it.required,
    contentMarkdown: it.contentMarkdown || '',
    maxDepth: Number.isInteger(it.maxDepth) ? it.maxDepth : 0,
    display: it.display || 'table',
    blanks: ((it.blanks as Raw[]) || []).map(blankFromServer),
    showTitle: it.showTitle !== false,
    numbered: it.numbered !== false,
    titleAlign: it.titleAlign === 'center' ? 'center' : 'left',
    newPage: !!it.newPage,
    _key: it.sectionId || nextKey(),
  };
};

export function draftFromVersion(version: Raw | null | undefined): Draft {
  const s = version?.settings || {};
  return {
    settings: {
      name: s.name || '',
      scope: s.scope || 'department',
      gated: !!s.gated,
      approvalSteps: ((s.approvalSteps as Raw[]) || []).map((st) => ({
        stepId: st.stepId || '',
        approverKind: st.approverKind || 'role',
        roleId: st.roleId || null,
        roleName: st.roleName || '',
        signs: !!st.signs,
        _key: st.stepId || nextKey(),
      })),
    },
    items: ((version?.items as Raw[]) || []).map(itemFromServer),
  };
}

export const splitValidation = (v: Raw | null | undefined): { errors: Failure[]; warnings: Failure[] } => ({
  errors: v?.failures || v?.errors || [],
  warnings: v?.warnings || [],
});

const TYPE_ICON = { locked: ICONS.lock, free: ICONS.notes, typed: ICONS.table };
const excerpt = (s: string | undefined, n = 60) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s || '');

const printNote = (item: Raw) =>
  [
    item.newPage ? 'New page' : null,
    item.showTitle === false ? 'Title hidden in print' : null,
    item.showTitle !== false && item.numbered === false ? 'No number' : null,
    item.showTitle !== false && item.titleAlign === 'center' ? 'Centered' : null,
  ]
    .filter(Boolean)
    .join(', ');

type RowProps = {
  item: DraftItem;
  index: number;
  count: number;
  selected: boolean;
  readOnly: boolean;
  onSelect: () => void;
  onMove: (d: number) => void;
  onDelete: () => void;
  onRemoveSpot: (() => void) | null;
};

function SmallIconButton({ label, name, disabled, onPress }: { label: string; name: typeof ICONS.up; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={4} onPress={onPress}>
      <View className="h-7 w-7 items-center justify-center rounded-full" style={{ opacity: disabled ? 0.35 : 1 }}>
        <Icon name={name} size={16} color={C.slate} />
      </View>
    </Pressable>
  );
}

function Row({ item, index, count, selected, readOnly, onSelect, onMove, onDelete, onRemoveSpot }: RowProps) {
  const spot = isSpot(item);
  const signature = isSignature(item);
  const name = spot ? ICONS.groups : signature ? ICONS.draw : TYPE_ICON[item.type as keyof typeof TYPE_ICON] || ICONS.notes;
  const title = spot
    ? `Reserved for ${item.invitedDepartmentName || 'another department'}`
    : signature
      ? 'Signatures'
      : String(item.title || '').trim() || 'Untitled section';
  const subtitle = spot
    ? [item.required ? 'Required' : 'Optional', excerpt(item.note)].filter(Boolean).join(' · ')
    : signature
      ? excerpt(((item.slots as Raw[]) || []).map((s) => String(s.label || '').trim() || 'No label').join(' · ') || 'No signing places yet')
      : [SECTION_TYPES[item.type]?.label, item.type === 'locked' ? null : item.required ? 'Required' : 'Optional', printNote(item)]
          .filter(Boolean)
          .join(' · ');
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onSelect}>
      <View
        className="flex-row items-center gap-2.5 rounded-lg border px-3 py-2"
        style={{ borderColor: selected ? C.accent : C.border, backgroundColor: selected ? C.blueBg : spot ? C.surface : '#fff' }}>
        <Icon name={name} size={18} color={spot ? C.indigo : C.slate} />
        <View className="min-w-0 flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text numberOfLines={1} className="text-[13px] font-semibold" style={{ color: C.navy }}>
              {title}
            </Text>
            {spot && item.status ? <StatusChip table={INVITATION_STATUS} status={item.status} /> : null}
          </View>
          <Text numberOfLines={1} className="text-[11.5px]" style={{ color: C.muted }}>
            {subtitle}
          </Text>
        </View>
        {!readOnly && (
          <View className="flex-row">
            <SmallIconButton label={`Move ${title} up`} name={ICONS.up} disabled={index === 0} onPress={() => onMove(-1)} />
            <SmallIconButton label={`Move ${title} down`} name={ICONS.down} disabled={index === count - 1} onPress={() => onMove(1)} />
            {spot && onRemoveSpot && <SmallIconButton label={`Remove ${title}`} name={ICONS.delete} onPress={onRemoveSpot} />}
            {!spot && <SmallIconButton label={`Delete ${title}`} name={ICONS.delete} onPress={onDelete} />}
          </View>
        )}
      </View>
    </Pressable>
  );
}

const ADD_OPTIONS = [
  ...Object.entries(SECTION_TYPES).map(([type, t]) => ({ type, label: t.label, hint: t.hint })),
  {
    type: 'signature',
    label: 'Signatures',
    hint: 'Where approvers sign, and blank places to sign on paper (like the candidate).',
  },
];

export function ItemsList({
  items,
  selectedKey,
  readOnly = false,
  onSelect,
  onMove,
  onDelete,
  onAdd,
  onInvite,
  onRemoveSpot,
}: {
  items: DraftItem[];
  selectedKey?: string | null;
  readOnly?: boolean;
  onSelect: (key: string) => void;
  onMove?: (index: number, d: number) => void;
  onDelete?: (index: number) => void;
  onAdd?: (type: string) => void;
  onInvite?: () => void;
  onRemoveSpot?: (index: number) => void;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <View>
      <View accessibilityLabel="Template sections" className="gap-1.5">
        {items.length === 0 && (
          <View className="items-center rounded-lg border border-dashed py-8" style={{ borderColor: C.border }}>
            <Text className="text-[13px]" style={{ color: C.muted }}>
              No sections yet.
            </Text>
          </View>
        )}
        {items.map((it, i) => (
          <Row
            key={it._key}
            item={it}
            index={i}
            count={items.length}
            readOnly={readOnly}
            selected={it._key === selectedKey}
            onSelect={() => onSelect(it._key)}
            onMove={(d) => onMove?.(i, d)}
            onDelete={() => onDelete?.(i)}
            onRemoveSpot={onRemoveSpot ? () => onRemoveSpot(i) : null}
          />
        ))}
      </View>
      {!readOnly && (
        <View className="mt-2.5 gap-2">
          <View className="flex-row flex-wrap gap-2">
            <Pressable accessibilityRole="button" onPress={() => setAdding((a) => !a)}>
              <View className="flex-row items-center gap-1 px-1 py-1">
                <Icon name={ICONS.add} size={16} color={C.primary} />
                <Text className="text-[13px] font-semibold" style={{ color: C.primary }}>
                  Add section
                </Text>
              </View>
            </Pressable>
            {onInvite && (
              <Pressable accessibilityRole="button" onPress={onInvite}>
                <View className="flex-row items-center gap-1 px-1 py-1">
                  <Icon name={ICONS.groups} size={16} color={C.primary} />
                  <Text className="text-[13px] font-semibold" style={{ color: C.primary }}>
                    Invite a department
                  </Text>
                </View>
              </Pressable>
            )}
          </View>
          {adding && (
            <View className="rounded-lg border bg-white" style={{ borderColor: C.border, maxWidth: 320 }}>
              {ADD_OPTIONS.map((o) => (
                <Pressable
                  key={o.type}
                  accessibilityRole="menuitem"
                  onPress={() => {
                    setAdding(false);
                    onAdd?.(o.type);
                  }}>
                  <View className="px-3 py-2">
                    <Text className="text-[13px] font-semibold" style={{ color: C.ink }}>
                      {o.label}
                    </Text>
                    <Text className="text-[11.5px]" style={{ color: C.muted }}>
                      {o.hint}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
