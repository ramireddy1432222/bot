import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/form-controls';
import { docIntelAdminApi, type Raw } from '@/lib/doc-intel/api';

import {
  BLANK_KINDS,
  C,
  DISPLAY_LABELS,
  INVITATION_STATUS,
  SCOPE_LABELS,
  SECTION_TYPES,
  StatusChip,
  WORKING_STATE,
  formatDate,
  messageOf,
  workingState,
} from './doc-intel-shared';
import { Alert, ICONS, Icon, Skeleton } from './doc-intel-ui';

const COLUMNS = ['flex-[1.6]', 'flex-1', 'flex-1', 'w-[130px]', 'w-[90px]', 'w-[150px]', 'w-[110px]', 'w-[130px]'];

type Entry = { details?: Raw; error?: string } | undefined;

export function AllTemplatesPanel() {
  const [rows, setRows] = useState<Raw[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, Entry>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await docIntelAdminApi.templates.list());
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const fetchDetails = async (templateId: string) => {
    setDetails((d) => ({ ...d, [templateId]: undefined }));
    try {
      const r = await docIntelAdminApi.templates.sections(templateId);
      setDetails((d) => ({ ...d, [templateId]: { details: r } }));
    } catch (e) {
      setDetails((d) => ({ ...d, [templateId]: { error: messageOf(e) } }));
    }
  };

  const toggle = (templateId: string) => {
    if (openId === templateId) {
      setOpenId(null);
      return;
    }
    setOpenId(templateId);
    if (!details[templateId]?.details) fetchDetails(templateId);
  };

  if (error) {
    return (
      <Alert severity="error" action={<AppButton label="Retry" variant="text" size="small" onPress={load} />}>
        {error}
      </Alert>
    );
  }

  return (
    <View className="overflow-hidden rounded-[14px] border bg-white" style={{ borderColor: C.border }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View className="min-w-[980px] flex-1">
          <View className="flex-row border-b px-5 py-3" style={{ backgroundColor: C.surface, borderColor: C.border }}>
            {['Template', 'Department', 'Created by', 'Scope', 'Live', 'Draft', 'Updated', ''].map((h, i) => (
              <Text key={`${h}${i}`} className={`text-[10px] font-bold uppercase tracking-[0.6px] ${COLUMNS[i]}`} style={{ color: C.muted }}>
                {h}
              </Text>
            ))}
          </View>
          {loading ? (
            <View className="px-5 py-3">
              <Skeleton height={28} />
              <Skeleton height={28} />
              <Skeleton height={28} />
            </View>
          ) : rows.length === 0 ? (
            <View className="items-center py-14">
              <View className="mb-2">
                <Icon name={ICONS.doc} size={40} color={C.border} />
              </View>
              <Text className="text-[13px]" style={{ color: C.muted }}>
                No department has made a template yet.
              </Text>
            </View>
          ) : (
            rows.map((t, i) => {
              const state = workingState(t.working);
              const open = openId === t.templateId;
              const entry = details[t.templateId];
              const live = t.liveVersionNo ?? t.latestPublishedVersionNo;
              return (
                <View key={t.templateId} style={{ borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderColor: C.border }}>
                  <View className="flex-row items-center px-5 py-3">
                    <Text numberOfLines={1} className={`pr-2 text-[13px] font-semibold ${COLUMNS[0]}`} style={{ color: C.navy }}>
                      {t.name}
                    </Text>
                    <Text numberOfLines={1} className={`pr-2 text-[12.5px] ${COLUMNS[1]}`} style={{ color: C.muted }}>
                      {t.domainDepartmentName}
                    </Text>
                    <Text numberOfLines={1} className={`pr-2 text-[12.5px] ${COLUMNS[2]}`} style={{ color: C.muted }}>
                      {t.createdByName || '—'}
                    </Text>
                    <Text className={`text-[12.5px] ${COLUMNS[3]}`} style={{ color: C.muted }}>
                      {SCOPE_LABELS[t.scope] || t.scope}
                    </Text>
                    <Text className={`text-[12.5px] font-semibold ${COLUMNS[4]}`} style={{ color: C.ink }}>
                      {live ? `v${live}` : '—'}
                    </Text>
                    <View className={COLUMNS[5]}>
                      {state ? (
                        <StatusChip table={WORKING_STATE} status={state} />
                      ) : (
                        <Text className="text-[12.5px]" style={{ color: C.faint }}>
                          —
                        </Text>
                      )}
                    </View>
                    <Text className={`text-[12px] ${COLUMNS[6]}`} style={{ color: C.muted }}>
                      {formatDate(t.updatedAt)}
                    </Text>
                    <View className={`items-end ${COLUMNS[7]}`}>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => toggle(t.templateId)}>
                        <View
                          className="h-8 flex-row items-center gap-1 rounded-lg border px-2.5"
                          style={{ backgroundColor: open ? C.indigo : '#fff', borderColor: open ? C.indigo : `${C.indigo}66` }}>
                          <Text className="text-[12px] font-semibold" style={{ color: open ? '#fff' : C.indigo }}>
                            {open ? 'Hide details' : 'Show details'}
                          </Text>
                          <Icon name={open ? ICONS.expandLess : ICONS.expandMore} size={16} color={open ? '#fff' : C.indigo} />
                        </View>
                      </Pressable>
                    </View>
                  </View>
                  {open && (
                    <View className="mx-5 mb-3.5 rounded-[10px] border px-4 py-3" style={{ backgroundColor: C.surface, borderColor: C.border }}>
                      {entry?.error ? (
                        <Alert
                          severity="error"
                          action={<AppButton label="Retry" variant="text" size="small" onPress={() => fetchDetails(t.templateId)} />}>
                          {entry.error}
                        </Alert>
                      ) : entry?.details ? (
                        <TemplateSections details={entry.details} />
                      ) : (
                        <View>
                          <Skeleton height={24} />
                          <Skeleton height={24} />
                        </View>
                      )}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const TYPE_ICON = { locked: ICONS.lock, free: ICONS.notes, typed: ICONS.table };

const Tag = ({ children }: { children: ReactNode }) => (
  <View className="rounded-md px-2 py-0.5" style={{ backgroundColor: C.slateBg }}>
    <Text className="text-[11px] font-semibold" style={{ color: C.slate }}>
      {children}
    </Text>
  </View>
);

function SectionRow({ item, n }: { item: Raw; n: number }) {
  if (item.kind === 'signature') {
    return (
      <View className="flex-row gap-2.5 py-2">
        <Icon name={ICONS.draw} size={18} color={C.slate} />
        <View className="min-w-0 flex-1">
          <Text className="text-[13px] font-semibold" style={{ color: C.navy }}>
            {n}. Signatures
          </Text>
          <Text className="mt-0.5 text-[11.5px]" style={{ color: C.muted }}>
            {((item.slots as Raw[]) || []).map((s) => s.label || 'No label').join(' · ') || 'No signing places'}
          </Text>
        </View>
      </View>
    );
  }
  if (item.kind === 'spot') {
    return (
      <View className="flex-row gap-2.5 py-2">
        <Icon name={ICONS.groups} size={18} color={C.indigo} />
        <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
          <Text className="text-[13px] font-semibold" style={{ color: C.navy }}>
            {n}. Reserved for {item.invitedDepartmentName || 'another department'}
          </Text>
          <Tag>{item.required ? 'Required' : 'Optional'}</Tag>
          {item.status ? <StatusChip table={INVITATION_STATUS} status={item.status} /> : null}
        </View>
      </View>
    );
  }
  const name = TYPE_ICON[item.type as keyof typeof TYPE_ICON] || ICONS.notes;
  const blanks: Raw[] = item.blanks;
  return (
    <View className="flex-row gap-2.5 py-2">
      <Icon name={name} size={18} color={C.slate} />
      <View className="min-w-0 flex-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="text-[13px] font-semibold" style={{ color: C.navy }}>
            {n}. {item.title || 'Untitled section'}
          </Text>
          <Tag>{SECTION_TYPES[item.type]?.label || item.type}</Tag>
          {item.type !== 'locked' && <Tag>{item.required ? 'Required' : 'Optional'}</Tag>}
        </View>
        {item.ownerDepartmentName ? (
          <Text className="mt-0.5 text-[11.5px]" style={{ color: C.muted }}>
            Owned by {item.ownerDepartmentName}
          </Text>
        ) : null}
        {item.guidance ? (
          <Text className="mt-1 text-[12.5px]" style={{ color: C.ink }}>
            {item.guidance}
          </Text>
        ) : null}
        {item.type === 'typed' && blanks.length > 0 && (
          <Text className="mt-1 text-[12px]" style={{ color: C.muted }}>
            {item.display ? `${DISPLAY_LABELS[item.display] || item.display} · ` : ''}
            Fields: {blanks.map((b) => `${b.label} (${BLANK_KINDS[b.kind] || b.kind}${b.required ? ', required' : ''})`).join(', ')}
          </Text>
        )}
      </View>
    </View>
  );
}

function VersionBlock({ heading, chip, items, last }: { heading: string; chip?: ReactNode; items: Raw[]; last: boolean }) {
  return (
    <View className={last ? '' : 'mb-3'}>
      <View className="mb-1 flex-row items-center gap-2">
        <Text className="text-[11px] font-bold uppercase tracking-[0.66px]" style={{ color: C.muted }}>
          {heading}
        </Text>
        {chip}
      </View>
      {items.length === 0 ? (
        <Text className="py-2 text-[12.5px]" style={{ color: C.faint }}>
          No sections yet.
        </Text>
      ) : (
        <View>
          {items.map((it, i) => (
            <View
              key={it.sectionId || it.spotId || i}
              style={i > 0 ? { borderTopWidth: 1, borderColor: C.border } : undefined}>
              <SectionRow item={it} n={i + 1} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function TemplateSections({ details }: { details: Raw }) {
  const { live, working } = details;
  if (!live && !working) {
    return (
      <Text className="text-[12.5px]" style={{ color: C.faint }}>
        No sections yet.
      </Text>
    );
  }
  const state = workingState(working);
  return (
    <View>
      {live && (
        <VersionBlock
          heading={`Live · v${live.versionNo}${live.publishedAt ? ` · published ${formatDate(live.publishedAt)}` : ''}`}
          items={live.items}
          last={!working}
        />
      )}
      {working && (
        <VersionBlock
          heading={`Draft · v${working.versionNo}`}
          chip={<StatusChip table={WORKING_STATE} status={state} />}
          items={working.items}
          last
        />
      )}
    </View>
  );
}
