import type { ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/form-controls';

import { PAGE_BG, REGISTER_ACCENT, type DataTemplate } from './kpi-model';
import { KICONS, Paper, Pill } from './kpi-ui';

export default function RegisterSectionAdmin({
  pageMode,
  showDtForm,
  dtFormView,
  dtLoading,
  dataTemplates,
  handleDtDownload,
  onUploadDts,
  openCreateDtMode,
  isMobile,
  viewingDt,
  dtDetailPanel,
  dtListPanel,
  emptyDtDetailState,
}: {
  pageMode?: string;
  showDtForm: boolean;
  dtFormView: ReactNode;
  dtLoading: boolean;
  dataTemplates: DataTemplate[];
  handleDtDownload: () => void;
  onUploadDts: () => void;
  openCreateDtMode: () => void;
  isMobile: boolean;
  viewingDt: DataTemplate | null;
  dtDetailPanel: ReactNode;
  dtListPanel: ReactNode;
  emptyDtDetailState: ReactNode;
}) {
  return (
    <View className="flex-1 p-3 sm:p-6" style={{ backgroundColor: PAGE_BG, borderRadius: pageMode ? 0 : 12, marginBottom: pageMode ? 0 : 24, minHeight: '100%' }}>
      {showDtForm ? (
        dtFormView
      ) : (
        <View>
          <View className="mb-5 flex-row flex-wrap items-center justify-between gap-4">
            <View className="flex-row items-center gap-2.5">
              <Text className="text-[22px] font-extrabold text-[#16223f]">Transaction Registers</Text>
              <Pill label={dtLoading ? 'Loading…' : `${dataTemplates.length} total`} color={REGISTER_ACCENT} bg={`${REGISTER_ACCENT}18`} bold fontSize={11} />
            </View>
            <View className="flex-row flex-wrap items-center gap-2">
              <AppButton size="small" variant="outlined" startIcon={KICONS.download} label="Download Template" onPress={handleDtDownload} disabled={dtLoading} />
              <AppButton size="small" variant="outlined" startIcon={KICONS.upload} label="Upload" onPress={onUploadDts} disabled={dtLoading} />
              <AppButton color={REGISTER_ACCENT} startIcon={KICONS.add} label="New Register" onPress={openCreateDtMode} disabled={dtLoading} />
            </View>
          </View>
          {dtLoading ? (
            <Paper className="items-center justify-center gap-4 p-16">
              <ActivityIndicator size="large" color={REGISTER_ACCENT} />
              <Text className="text-[13px] font-semibold text-[#64748b]">Loading Transaction Registers…</Text>
            </Paper>
          ) : dataTemplates.length === 0 ? (
            <Paper className="items-center p-12">
              <Text className="text-center text-[14px] text-[#94a3b8]">
                No transaction registers found. Click <Text className="font-bold">New Register</Text> to add one.
              </Text>
            </Paper>
          ) : isMobile ? (
            viewingDt ? dtDetailPanel : dtListPanel
          ) : (
            <View className="flex-row items-start gap-5">
              <View className="w-[340px]">{dtListPanel}</View>
              <View className="min-w-0 flex-1">{viewingDt ? dtDetailPanel : emptyDtDetailState}</View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
