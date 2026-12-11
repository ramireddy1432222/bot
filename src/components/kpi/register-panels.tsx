import { Pressable, Text, View } from 'react-native';

import type { AskConfirm } from '@/components/ui/confirm-dialog';
import { AppButton, TextField } from '@/components/ui/form-controls';
import { dropdownOptions, useLovLists } from '@/lib/lov';

import { BP_BORDER, REGISTER_ACCENT, type DataTemplate, type Id } from './kpi-model';
import { DetailSection, KIcon, KICONS, Paper, Pill } from './kpi-ui';

export function RegisterListPanel({
  viewingDtId,
  setViewingDtId,
  dtSearchQuery,
  setDtSearchQuery,
  groupedAdminDts,
}: {
  isMobile: boolean;
  viewingDtId: Id | null;
  setViewingDtId: (id: Id | null) => void;
  dtSearchQuery: string;
  setDtSearchQuery: (v: string) => void;
  groupedAdminDts: [string, DataTemplate[]][];
}) {
  return (
    <Paper className="overflow-hidden">
      <View className="p-3" style={{ borderBottomWidth: 1, borderBottomColor: BP_BORDER }}>
        <TextField
          filled
          startIcon={KICONS.search}
          startIconColor="#94a3b8"
          placeholder="Search registers…"
          value={dtSearchQuery}
          onChangeText={setDtSearchQuery}
        />
      </View>
      <View>
        {groupedAdminDts.length === 0 ? (
          <Text className="py-8 text-center text-[13px] text-[#94a3b8]">No registers match your search.</Text>
        ) : (
          groupedAdminDts.map(([dept, deptDts]) => (
            <View key={dept}>
              <Text className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase text-[#94a3b8]" style={{ letterSpacing: 0.6 }}>
                {dept}
              </Text>
              {deptDts.map((d) => {
                const active = d.id === viewingDtId;
                return (
                  <Pressable
                    key={String(d.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setViewingDtId(d.id)}
                    className={`flex-row items-center gap-2.5 px-4 py-2.5 ${active ? '' : 'hover:bg-[#f8fafc]'}`}
                    style={{
                      borderLeftWidth: 3,
                      borderLeftColor: active ? REGISTER_ACCENT : 'transparent',
                      backgroundColor: active ? `${REGISTER_ACCENT}0F` : 'transparent',
                    }}>
                    <View className="h-[30px] w-[30px] items-center justify-center rounded-md" style={{ backgroundColor: REGISTER_ACCENT }}>
                      <KIcon name={KICONS.table} size={16} color="#fff" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className="text-[13.5px] font-bold text-[#16223f]">
                        {d.name}
                      </Text>
                      <Text numberOfLines={1} className="text-[11.5px] text-[#94a3b8]">
                        {d.fields?.length || 0} fields · {d.department || 'General'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
      </View>
    </Paper>
  );
}

const HEAD = 'text-[11px] font-bold uppercase text-[#64748b]';

export function RegisterDetailPanel({
  isMobile,
  setViewingDtId,
  askConfirm,
  viewingDt,
  handleEditDtClick,
  handleDeleteDt,
}: {
  isMobile: boolean;
  setViewingDtId: (id: Id | null) => void;
  askConfirm: AskConfirm;
  viewingDt: DataTemplate;
  handleEditDtClick: (dt: DataTemplate) => void;
  handleDeleteDt: (id: Id) => Promise<void>;
}) {
  const lovLists = useLovLists();
  const fields = viewingDt.fields || [];
  return (
    <Paper className="p-5 sm:p-6">
      <View className="mb-4 flex-row flex-wrap items-start justify-between gap-4">
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
          {isMobile && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => setViewingDtId(null)}
              className="h-8 w-8 items-center justify-center rounded-full hover:bg-black/5">
              <KIcon name={KICONS.back} size={18} color="#475569" />
            </Pressable>
          )}
          <View className="h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: REGISTER_ACCENT }}>
            <KIcon name={KICONS.table} size={20} color="#fff" />
          </View>
          <Text className="min-w-0 shrink text-[17px] font-extrabold text-[#16223f]">{viewingDt.name}</Text>
        </View>
        <View className="flex-row gap-2">
          <AppButton size="small" variant="outlined" startIcon={KICONS.edit} label="Edit" onPress={() => handleEditDtClick(viewingDt)} />
          <AppButton
            size="small"
            variant="outlined"
            color="#d32f2f"
            startIcon={KICONS.delete}
            label="Delete"
            onPress={() =>
              askConfirm(
                'Delete Transaction Register?',
                'Are you sure you want to delete this transaction register?',
                () => handleDeleteDt(viewingDt.id),
                'Delete',
                'error',
              )
            }
          />
        </View>
      </View>

      <View className="mb-5 flex-row flex-wrap gap-2">
        {viewingDt.department ? <Pill label={viewingDt.department} iconName={KICONS.apartment} color="#1d4ed8" bg="#dbeafe" height={24} /> : null}
        <Pill label={`${fields.length} Fields`} iconName={KICONS.table} color={REGISTER_ACCENT} bg={`${REGISTER_ACCENT}18`} bold height={24} />
      </View>

      <View className="mb-4 h-px bg-[#e2e8f0]" />

      <DetailSection
        iconName={KICONS.table}
        label="Fields & Data Types"
        color={REGISTER_ACCENT}
        count={String(fields.length)}
        empty={!fields.length && 'No fields defined in this register yet.'}>
        {fields.length ? (
          <View className="w-full">
            <View className="gap-1.5 pb-1.5 sm:flex-row" style={{ borderBottomWidth: 1, borderBottomColor: '#e2e8f0' }}>
              <Text className={`${HEAD} sm:flex-[1.5]`} style={{ letterSpacing: 0.5 }}>Field Label</Text>
              <Text className={`${HEAD} sm:flex-1`} style={{ letterSpacing: 0.5 }}>Data Type</Text>
              <Text className={`${HEAD} sm:flex-[2]`} style={{ letterSpacing: 0.5 }}>Description</Text>
            </View>
            <View className="mt-2 gap-2">
              {fields.map((f, i) => {
                const options = f.type === 'Dropdown' ? dropdownOptions(f, lovLists) : [];
                return (
                  <View
                    key={String(f.id ?? i)}
                    className="gap-1.5 py-1 sm:flex-row sm:items-center"
                    style={{ borderBottomWidth: 1, borderBottomColor: '#f1f5f9', borderStyle: 'dashed' }}>
                    <Text className="text-[13px] font-bold text-[#16223f] sm:flex-[1.5]">{f.label}</Text>
                    <View className="sm:flex-1">
                      <Pill label={f.type || 'Text'} color="#475569" bg="#fff" border={BP_BORDER} height={20} fontSize={11} />
                      {f.type === 'Dropdown' && (
                        <View className="mt-1.5 flex-row flex-wrap gap-1">
                          {f.lovListId ? (
                            <Text className="w-full text-[11px] font-bold text-[#475569]">From list: {lovLists[f.lovListId]?.name || f.lovListId}</Text>
                          ) : null}
                          {options.length ? (
                            options.map((o, j) => <Pill key={`${o.value}-${j}`} label={o.label} color="#075985" bg="#e0f2fe" bold height={20} fontSize={11} />)
                          ) : (
                            <Text className="text-[11.5px] text-[#94a3b8]">No options yet</Text>
                          )}
                        </View>
                      )}
                    </View>
                    <Text className="text-[12.5px] sm:flex-[2]" style={{ color: f.description ? '#64748b' : '#94a3b8' }}>
                      {f.description || '—'}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </DetailSection>
    </Paper>
  );
}
