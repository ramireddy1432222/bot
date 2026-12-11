import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import FormulaBuilderDialog from './formula-builder-dialog';
import { BP_BORDER, formatFormulaString } from './kpi-model';
import { KpiDetailPanel, KpiListPanel } from './kpi-panels';
import KpiSectionAdmin from './kpi-section-admin';
import { KIcon, KICONS, PageSnackbar, Paper } from './kpi-ui';
import RegisterFormView from './register-form-view';
import { RegisterDetailPanel, RegisterListPanel } from './register-panels';
import RegisterSectionAdmin from './register-section-admin';
import type { KpisPageProps } from './kpi-page-types';
import useKpisPage from './use-kpis-page';

export default function KpisPage(props: KpisPageProps) {
  const { width } = useWindowDimensions();
  const s = useKpisPage(props, width);
  const r = s.register;
  const { pageMode } = s;

  const kpiListPanel = (
    <KpiListPanel
      isMobile={s.singlePane}
      viewingKpiId={s.viewingKpiId}
      setViewingKpiId={s.setViewingKpiId}
      kpiSearchQuery={s.kpiSearchQuery}
      setKpiSearchQuery={s.setKpiSearchQuery}
      groupedAdminKpis={s.groupedAdminKpis}
    />
  );
  const kpiDetailPanel = s.viewingKpi && (
    <KpiDetailPanel
      isMobile={s.singlePane}
      setViewingKpiId={s.setViewingKpiId}
      handleEditKpiClick={s.handleEditKpiClick}
      askConfirm={s.askConfirm}
      viewingKpi={s.viewingKpi}
      viewingKpiRegister={s.viewingKpiRegister}
      handleDeleteKpi={s.handleDeleteKpi}
    />
  );
  const emptyKpiDetailState = (
    <Paper className="items-center p-12" style={{ borderColor: BP_BORDER }}>
      <Text className="text-center text-[14px] text-[#94a3b8]">Select a KPI to view its details.</Text>
    </Paper>
  );
  const dtFormView = (
    <RegisterFormView
      canCreateDepartment={s.canCreateDepartment}
      isDtCreateMode={r.isDtCreateMode}
      selectedDtId={r.selectedDtId}
      dtFormName={r.dtFormName}
      setDtFormName={r.setDtFormName}
      dtFormDepartment={r.dtFormDepartment}
      setDtFormDepartment={r.setDtFormDepartment}
      dtFormFields={r.dtFormFields}
      kpiDraftPendingRegister={r.kpiDraftPendingRegister}
      departments={s.departments}
      handleCancelDtFormAndReturnToKpi={r.handleCancelDtFormAndReturnToKpi}
      askConfirm={s.askConfirm}
      resetDtForm={r.resetDtForm}
      handleAddDtFormField={r.handleAddDtFormField}
      handleUpdateDtFormField={r.handleUpdateDtFormField}
      handleRemoveDtFormField={r.handleRemoveDtFormField}
      handleSaveDtForm={r.handleSaveDtForm}
      handleDeleteDt={r.handleDeleteDt}
      goCreateDepartmentFromRegister={r.goCreateDepartmentFromRegister}
    />
  );

  const dtListPanel = (
    <RegisterListPanel
      isMobile={s.singlePane}
      viewingDtId={r.viewingDtId}
      setViewingDtId={r.setViewingDtId}
      dtSearchQuery={r.dtSearchQuery}
      setDtSearchQuery={r.setDtSearchQuery}
      groupedAdminDts={r.groupedAdminDts}
    />
  );
  const dtDetailPanel = r.viewingDt && (
    <RegisterDetailPanel
      isMobile={s.singlePane}
      setViewingDtId={r.setViewingDtId}
      askConfirm={s.askConfirm}
      viewingDt={r.viewingDt}
      handleEditDtClick={r.handleEditDtClick}
      handleDeleteDt={r.handleDeleteDt}
    />
  );
  const emptyDtDetailState = (
    <Paper className="items-center p-12" style={{ borderColor: BP_BORDER }}>
      <Text className="text-center text-[14px] text-[#94a3b8]">Select a transaction register to view its schema and details.</Text>
    </Paper>
  );

  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1"
        contentContainerClassName={`grow ${s.isAdminKpisPage || s.isAdminRegistersPage || pageMode ? '' : 'p-3 sm:p-5'}`}
        keyboardShouldPersistTaps="handled"
        onLayout={(e) => s.setPageWidth(Math.round(e.nativeEvent.layout.width))}>
        {s.rolesReturnTo && (
          <View className="mb-4 px-3 pt-3 sm:px-6">
            <Pressable
              accessibilityRole="button"
              onPress={s.cancelBackToRoles}
              className="mb-2 flex-row items-center gap-1.5 self-start rounded-lg bg-[#f8fafc] px-3 py-1 hover:border-[#7c3aed]"
              style={{ borderWidth: 1, borderColor: '#e2e8f0' }}>
              <KIcon name={KICONS.back} size={13} color="#64748b" />
              <Text className="text-[13px] font-semibold text-[#64748b]">Cancel & Go Back to Role</Text>
            </Pressable>
            <Text className="text-[12.5px] text-[#64748b]">
              Fill in the new KPI below, then click <Text className="font-bold">Create</Text> to add it to the role and return.
            </Text>
          </View>
        )}

        {pageMode !== 'registers' &&
          (r.kpiDraftPendingRegister ? (
            <View className="flex-1 bg-[#f8fafd] p-4 sm:p-6" style={{ borderRadius: pageMode ? 0 : 12 }}>
              {dtFormView}
            </View>
          ) : (
            <KpiSectionAdmin
              pageMode={pageMode}
              showKpiForm={s.showKpiForm}
              resetKpiForm={s.rolesReturnTo ? s.cancelBackToRoles : s.resetKpiForm}
              isKpiCreateMode={s.isKpiCreateMode}
              kpiFormName={s.kpiFormName}
              setKpiFormName={s.setKpiFormName}
              departments={s.departments}
              kpiFormDepartment={s.kpiFormDepartment}
              setKpiFormDepartment={s.setKpiFormDepartment}
              canCreateDepartment={s.canCreateDepartment}
              goCreateDepartmentFromKpi={s.goCreateDepartmentFromKpi}
              kpiFormTargetType={s.kpiFormTargetType}
              setKpiFormTargetType={s.setKpiFormTargetType}
              kpiFormIndicatorType={s.kpiFormIndicatorType}
              setKpiFormIndicatorType={s.setKpiFormIndicatorType}
              kpiFormDescription={s.kpiFormDescription}
              setKpiFormDescription={s.setKpiFormDescription}
              dataTemplateNames={s.dataTemplateNames}
              kpiFormDataTemplateName={s.kpiFormDataTemplateName}
              handleRegisterChange={s.handleRegisterChange}
              selectedKpiId={s.selectedKpiId}
              kpiFormCalculationType={s.kpiFormCalculationType}
              kpiFormCalculationField={s.kpiFormCalculationField}
              kpiFormFormula={s.kpiFormFormula}
              setKpiFormFormula={s.setKpiFormFormula}
              setKpiFormCalculationType={s.setKpiFormCalculationType}
              setKpiFormCalculationField={s.setKpiFormCalculationField}
              handleRedirectToAddRegister={r.handleRedirectToAddRegister}
              selectedRegisterObj={s.selectedRegisterObj}
              selectedRegisterFields={s.selectedRegisterFields}
              handleCalcFieldChange={s.handleCalcFieldChange}
              handleOpenFormulaModal={s.handleOpenFormulaModal}
              askConfirm={s.askConfirm}
              handleDeleteKpi={s.handleDeleteKpi}
              handleSaveKpiForm={s.handleSaveKpiForm}
              kpiLoading={s.kpiLoading}
              kpis={s.kpis}
              handleKpisDownload={s.handleKpisDownload}
              onUploadKpis={s.handleKpisUpload}
              openCreateKpiMode={s.openCreateKpiMode}
              isMobile={s.singlePane}
              viewingKpi={s.viewingKpi}
              kpiListPanel={kpiListPanel}
              kpiDetailPanel={kpiDetailPanel}
              emptyKpiDetailState={emptyKpiDetailState}
            />
          ))}

        {pageMode !== 'kpis' && !r.kpiDraftPendingRegister && s.isAdminRegistersPage && (
          <RegisterSectionAdmin
            pageMode={pageMode}
            showDtForm={r.showDtForm}
            dtFormView={dtFormView}
            dtLoading={s.dtLoading}
            dataTemplates={s.dataTemplates}
            handleDtDownload={s.handleDtDownload}
            onUploadDts={s.handleDtUpload}
            openCreateDtMode={r.openCreateDtMode}
            isMobile={s.singlePane}
            viewingDt={r.viewingDt}
            dtDetailPanel={dtDetailPanel}
            dtListPanel={dtListPanel}
            emptyDtDetailState={emptyDtDetailState}
          />
        )}
      </ScrollView>

      {s.confirmDialog}

      {s.formulaModal.open && (
        <FormulaBuilderDialog
          open={s.formulaModal.open}
          onClose={s.closeFormulaModal}
          onApply={s.applyFormula}
          kpiName={s.formulaModal.kpiName}
          targetType={s.formulaModal.targetType}
          allKpis={s.kpis.map((k) => ({ name: k.name, formula: formatFormulaString(k.formula) }))}
          dataTemplate={s.getTemplateByName(s.formulaModal.dataTemplateName)}
          dataTemplateName={s.formulaModal.dataTemplateName || ''}
          allDataTemplates={s.dataTemplates}
          initialFormula={s.formulaModal.initialFormula}
        />
      )}

      <PageSnackbar snackbar={s.snackbar} onClose={s.closeSnackbar} />
    </View>
  );
}
