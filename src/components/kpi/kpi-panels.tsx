import { Pressable, Text, View } from 'react-native';

import type { AskConfirm } from '@/components/ui/confirm-dialog';
import { AppButton, TextField } from '@/components/ui/form-controls';
import { toTargetType, useTargetDirectionLabel } from '@/lib/lov';

import { BP_BORDER, C_PURPLE, C_TEAL, KPI_ACCENT, type DataTemplate, type Id, type KpiItem } from './kpi-model';
import { DetailSection, KIcon, KICONS, Paper, Pill } from './kpi-ui';

export function KpiListPanel({
  viewingKpiId,
  setViewingKpiId,
  kpiSearchQuery,
  setKpiSearchQuery,
  groupedAdminKpis,
}: {
  isMobile: boolean;
  viewingKpiId: Id | null;
  setViewingKpiId: (id: Id | null) => void;
  kpiSearchQuery: string;
  setKpiSearchQuery: (v: string) => void;
  groupedAdminKpis: [string, KpiItem[]][];
}) {
  return (
    <Paper className="overflow-hidden">
      <View className="p-3" style={{ borderBottomWidth: 1, borderBottomColor: BP_BORDER }}>
        <TextField
          filled
          startIcon={KICONS.search}
          startIconColor="#94a3b8"
          placeholder="Search KPIs…"
          value={kpiSearchQuery}
          onChangeText={setKpiSearchQuery}
        />
      </View>
      <View>
        {groupedAdminKpis.length === 0 ? (
          <Text className="py-8 text-center text-[13px] text-[#94a3b8]">No KPIs match your search.</Text>
        ) : (
          groupedAdminKpis.map(([dept, deptKpis]) => (
            <View key={dept}>
              <Text className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase text-[#94a3b8]" style={{ letterSpacing: 0.6 }}>
                {dept}
              </Text>
              {deptKpis.map((k) => {
                const active = k.id === viewingKpiId;
                return (
                  <Pressable
                    key={String(k.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setViewingKpiId(k.id)}
                    className={`flex-row items-center gap-2.5 px-4 py-2.5 ${active ? '' : 'hover:bg-[#f8fafc]'}`}
                    style={{
                      borderLeftWidth: 3,
                      borderLeftColor: active ? KPI_ACCENT : 'transparent',
                      backgroundColor: active ? `${KPI_ACCENT}0F` : 'transparent',
                    }}>
                    <View className="h-[30px] w-[30px] items-center justify-center rounded-md" style={{ backgroundColor: KPI_ACCENT }}>
                      <KIcon name={KICONS.target} size={16} color="#fff" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className="text-[13.5px] font-bold text-[#16223f]">
                        {k.name}
                      </Text>
                      <Text numberOfLines={1} className="text-[11.5px] text-[#94a3b8]">
                        {k.dataTemplateName || 'No register'} {k.formula ? `· ${k.formula}` : ''}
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

export function KpiDetailPanel({
  isMobile,
  setViewingKpiId,
  handleEditKpiClick,
  askConfirm,
  viewingKpi,
  viewingKpiRegister,
  handleDeleteKpi,
}: {
  isMobile: boolean;
  setViewingKpiId: (id: Id | null) => void;
  handleEditKpiClick: (k: KpiItem) => void;
  askConfirm: AskConfirm;
  viewingKpi: KpiItem;
  viewingKpiRegister: DataTemplate | null;
  handleDeleteKpi: (id: Id) => Promise<void>;
}) {
  const directionLabel = useTargetDirectionLabel();
  const desc = toTargetType(viewingKpi.targetType) === 'DESC';
  const fields = viewingKpiRegister?.fields || [];
  return (
    <Paper className="p-5 sm:p-6">
      <View className="mb-4 flex-row flex-wrap items-start justify-between gap-4">
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
          {isMobile && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => setViewingKpiId(null)}
              className="h-8 w-8 items-center justify-center rounded-full hover:bg-black/5">
              <KIcon name={KICONS.back} size={18} color="#475569" />
            </Pressable>
          )}
          <View className="h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: KPI_ACCENT }}>
            <KIcon name={KICONS.target} size={20} color="#fff" />
          </View>
          <Text className="min-w-0 shrink text-[17px] font-extrabold text-[#16223f]">{viewingKpi.name}</Text>
        </View>
        <View className="flex-row gap-2">
          <AppButton size="small" variant="outlined" startIcon={KICONS.edit} label="Edit" onPress={() => handleEditKpiClick(viewingKpi)} />
          <AppButton
            size="small"
            variant="outlined"
            color="#d32f2f"
            startIcon={KICONS.delete}
            label="Delete"
            onPress={() =>
              askConfirm('Delete KPI?', 'Are you sure you want to delete this KPI template?', () => handleDeleteKpi(viewingKpi.id), 'Delete', 'error')
            }
          />
        </View>
      </View>

      <View className="mb-5 flex-row flex-wrap gap-2">
        {viewingKpi.department ? (
          <Pill label={viewingKpi.department} iconName={KICONS.apartment} color="#1d4ed8" bg="#dbeafe" height={24} />
        ) : null}
        <Pill
          label={directionLabel(viewingKpi.targetType)}
          iconName={desc ? KICONS.trendDown : KICONS.trendUp}
          color={desc ? '#b45309' : '#15803d'}
          bg={desc ? '#fef3c7' : '#dcfce7'}
          height={24}
        />
      </View>

      <View className="mb-4 h-px bg-[#e2e8f0]" />

      <DetailSection
        iconName={KICONS.quote}
        label="Description"
        color="#475569"
        count={viewingKpi.description ? '1' : '0'}
        empty={!viewingKpi.description && 'No description provided.'}>
        {viewingKpi.description ? (
          <Text className="text-[13px] leading-[21px] text-[#334155]">{viewingKpi.description}</Text>
        ) : null}
      </DetailSection>

      <DetailSection
        iconName={KICONS.table}
        label="Transaction Register"
        color={C_TEAL}
        count={viewingKpi.dataTemplateName ? 'Linked' : '0'}
        empty={!viewingKpi.dataTemplateName && 'No transaction register linked.'}>
        {viewingKpi.dataTemplateName ? (
          <View className="w-full">
            <View className="mb-2 flex-row flex-wrap items-center gap-2">
              <Text className="text-[13.5px] font-bold text-[#0f172a]">{viewingKpi.dataTemplateName}</Text>
              {fields.length ? <Pill label={`${fields.length} fields`} color={C_TEAL} bg={`${C_TEAL}18`} bold height={20} fontSize={11} /> : null}
            </View>
            {fields.length ? (
              <View className="mt-1 flex-row flex-wrap gap-1.5">
                {fields.map((f, i) => (
                  <Pill key={String(f.id ?? i)} label={`${f.label || f.name} (${f.type || 'Text'})`} color="#475569" bg="#fff" border={BP_BORDER} />
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </DetailSection>

      <DetailSection
        iconName={KICONS.functions}
        label="Formula & Calculation"
        color={C_PURPLE}
        count={viewingKpi.formula ? 'Defined' : '0'}
        empty={!viewingKpi.formula && 'No formula defined.'}>
        {viewingKpi.formula ? (
          <View
            className="max-w-full flex-row items-center gap-2 self-start rounded-lg bg-[#f8fafc] px-3 py-1.5"
            style={{ borderWidth: 1, borderColor: BP_BORDER }}>
            <KIcon name={KICONS.functions} size={16} color={C_PURPLE} />
            <Text className="min-w-0 shrink text-[13px] font-semibold" style={{ color: C_PURPLE, fontFamily: 'monospace' }}>
              {viewingKpi.formula}
            </Text>
          </View>
        ) : null}
      </DetailSection>
    </Paper>
  );
}
