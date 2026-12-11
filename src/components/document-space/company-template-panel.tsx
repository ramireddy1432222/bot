import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/form-controls';
import type { IconName } from '@/components/ui/icon';
import SaveButton from '@/components/ui/save-button';
import type { DownloadedFile } from '@/lib/api-download';
import { docIntelAdminApi } from '@/lib/doc-intel/api';
import { pickFile, type PickedFile } from '@/lib/file-transfer';

import {
  ActivateGenericDialog,
  CoverThumbnail,
  GenericCheckResult,
  GenericHelp,
  GenericPreviewDrawer,
  type GenericRow,
} from './company-template-parts';
import {
  C,
  ConfirmDialog,
  GENERIC_SOURCE_LABELS,
  GENERIC_STATUS,
  StatusChip,
  failedCheck,
  formatDate,
  genericVersionLabel,
  messageOf,
  type CheckResult,
} from './doc-intel-shared';
import { Alert, ICONS, Icon, Skeleton, Snackbar, type Severity } from './doc-intel-ui';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const isDocx = (file: { name?: string } | null) => /\.docx$/i.test(file?.name || '');

const SectionLabel = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <Text className={`text-[11px] font-bold uppercase tracking-[0.66px] ${className}`} style={{ color: C.faint }}>
    {children}
  </Text>
);

function RowAction({
  label,
  icon,
  onPress,
  disabled,
  busy,
  color = C.primary,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  color?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled || busy} hitSlop={4} onPress={onPress}>
      <View className="h-8 w-8 items-center justify-center rounded-full">
        {busy ? <ActivityIndicator size="small" color={color} /> : <Icon name={icon} size={18} color={disabled ? C.border : color} />}
      </View>
    </Pressable>
  );
}

function SelectedFile({
  file,
  checking,
  check,
  onClear,
  disabled,
}: {
  file: PickedFile;
  checking: boolean;
  check: CheckResult | null;
  onClear: () => void;
  disabled: boolean;
}) {
  const icon = checking ? (
    <ActivityIndicator size="small" color={C.primary} />
  ) : check?.ok ? (
    <Icon name={ICONS.checkCircle} size={17} color={C.green} />
  ) : check ? (
    <Icon name={ICONS.error} size={17} color={C.red} />
  ) : null;
  return (
    <View
      className="max-w-full flex-row items-center gap-2 rounded-full border py-1 pl-2.5 pr-1 sm:max-w-[320px]"
      style={{ backgroundColor: C.surface, borderColor: C.border }}>
      {icon}
      <Text numberOfLines={1} className="min-w-0 shrink text-[13px] font-semibold" style={{ color: C.ink }}>
        {file.name}
      </Text>
      {checking && (
        <Text className="text-[12px]" style={{ color: C.muted }}>
          Checking…
        </Text>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel="Clear selected file" disabled={disabled} hitSlop={6} onPress={onClear}>
        <View
          className="h-5 w-5 items-center justify-center rounded-full border bg-white"
          style={{ borderColor: C.border, boxShadow: '0 1px 3px rgba(15,23,42,.18)' }}>
          <Icon name={ICONS.close} size={12} color={C.slate} />
        </View>
      </Pressable>
    </View>
  );
}

const HISTORY_COLUMNS = [
  { label: 'Version', className: 'w-[90px]' },
  { label: 'Source', className: 'flex-[1.2]' },
  { label: 'Status', className: 'w-[140px]' },
  { label: 'Uploaded', className: 'w-[120px]' },
  { label: 'Uploaded by', className: 'flex-1' },
  { label: '', className: 'w-[150px]' },
];

export function CompanyTemplatePanel() {
  const [rows, setRows] = useState<GenericRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [file, setFile] = useState<PickedFile | null>(null);
  const [fileError, setFileError] = useState('');
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [uploading, setUploading] = useState(false);
  const checkSeq = useRef(0);

  const [previewRow, setPreviewRow] = useState<GenericRow | null>(null);
  const [activateRow, setActivateRow] = useState<GenericRow | null>(null);
  const [deleteRow, setDeleteRow] = useState<GenericRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [snack, setSnack] = useState<{ open: boolean; message: string; severity: Severity }>({ open: false, message: '', severity: 'success' });

  const showSnack = (message: string, severity: Severity = 'success') => setSnack({ open: true, message, severity });
  const closeSnack = useCallback(() => setSnack((p) => ({ ...p, open: false })), []);

  const previews = useRef(new Map<string, Promise<DownloadedFile>>());
  const getPreview = useCallback((row: GenericRow) => {
    const id = row.genericId;
    if (!previews.current.has(id)) {
      const pending = Promise.resolve().then(() =>
        docIntelAdminApi.generics.preview(id, `${row.fileName.replace(/\.[^.]+$/, '')} ${genericVersionLabel(row)}.pdf`),
      );
      pending.catch(() => previews.current.delete(id));
      previews.current.set(id, pending);
    }
    return previews.current.get(id)!;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setRows((await docIntelAdminApi.generics.list()) as GenericRow[]);
    } catch (e) {
      setLoadError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const active = rows.find((r) => r.isActive) || null;

  const runCheck = async (f: PickedFile) => {
    const seq = ++checkSeq.current;
    setChecking(true);
    let result: CheckResult;
    try {
      result = (await docIntelAdminApi.generics.validate(f)) as CheckResult;
    } catch (e) {
      result = failedCheck(e);
    }
    if (seq !== checkSeq.current) return;
    setCheck(result);
    setChecking(false);
  };

  const clearFile = () => {
    checkSeq.current += 1;
    setFile(null);
    setFileError('');
    setCheck(null);
    setChecking(false);
  };

  const chooseFile = async () => {
    const f = await pickFile([DOCX_MIME]);
    if (!f) return;
    clearFile();
    if (!isDocx(f)) {
      setFileError('Upload a Word document (.docx).');
      return;
    }
    setFile(f);
    runCheck(f);
  };

  const makeActive = async () => {
    if (!file || !check?.ok || uploading) return;
    setUploading(true);
    try {
      await docIntelAdminApi.generics.upload(file);
      showSnack('New company template is active. Open drafts use it at their next print.');
      clearFile();
      await load();
    } catch (e) {
      setCheck(failedCheck(e));
    } finally {
      setUploading(false);
    }
  };

  const removeActive = async () => {
    setRemoving(true);
    try {
      await docIntelAdminApi.generics.removeActive();
      setConfirmRemove(false);
      showSnack('Removed. Documents use the BotsPlanet default look again.');
      await load();
    } catch (e) {
      setConfirmRemove(false);
      showSnack(messageOf(e), 'error');
    } finally {
      setRemoving(false);
    }
  };

  const deleteVersion = async () => {
    if (!deleteRow) return;
    setDeleting(true);
    try {
      await docIntelAdminApi.generics.remove(deleteRow.genericId);
      previews.current.delete(deleteRow.genericId);
      showSnack(`${genericVersionLabel(deleteRow)} was deleted.`);
      setDeleteRow(null);
      await load();
    } catch (e) {
      setDeleteRow(null);
      showSnack(messageOf(e), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const onActivated = async (row: GenericRow) => {
    setActivateRow(null);
    showSnack(`${genericVersionLabel(row)} is active. Open drafts use it at their next print.`);
    await load();
  };

  const download = async (row: GenericRow) => {
    setDownloadingId(row.genericId);
    try {
      await docIntelAdminApi.generics.download(row.genericId, row.fileName);
    } catch (e) {
      showSnack(messageOf(e), 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const canRemove = active?.source === 'admin';

  return (
    <View className="gap-4">
      <Snackbar open={snack.open} message={snack.message} severity={snack.severity} onClose={closeSnack} />
      {loadError ? (
        <Alert severity="error" action={<AppButton label="Retry" variant="text" size="small" onPress={load} />}>
          {loadError}
        </Alert>
      ) : null}

      <View className="overflow-hidden rounded-2xl border bg-white md:flex-row" style={{ borderColor: C.border }}>
        <View className="min-w-0 p-4 sm:p-6 md:flex-[1.55]">
          <SectionLabel className="mb-4">In use now</SectionLabel>
          {loading ? (
            <View className="flex-row items-center gap-5">
              <Skeleton width={116} height={164} />
              <View className="flex-1">
                <Skeleton width="50%" height={28} />
                <Skeleton width="35%" />
                <Skeleton width="60%" height={40} />
              </View>
            </View>
          ) : active ? (
            <View className="flex-row items-center gap-5">
              <CoverThumbnail row={active} onOpen={() => setPreviewRow(active)} />
              <View className="min-w-0 flex-1 items-start">
                <Text numberOfLines={1} className="max-w-full text-[17px] font-bold leading-[22px]" style={{ color: C.navy }}>
                  {active.fileName}
                </Text>
                <Text className="mt-1 text-[12.5px]" style={{ color: C.muted }}>
                  {GENERIC_SOURCE_LABELS[active.source] || active.source} · {genericVersionLabel(active)}
                </Text>
                <Text className="text-[12.5px]" style={{ color: C.muted }}>
                  {active.source === 'admin' && active.uploadedAt
                    ? `Uploaded on ${formatDate(active.uploadedAt)}${active.uploadedByName ? ` by ${active.uploadedByName}` : ''}`
                    : 'Built into BotsPlanet'}
                </Text>
                <View className="mt-4 flex-row flex-wrap gap-2">
                  <AppButton label="Preview" variant="outlined" size="small" startIcon={ICONS.eye} onPress={() => setPreviewRow(active)} />
                  <AppButton
                    label="Download"
                    variant="outlined"
                    size="small"
                    startIcon={ICONS.download}
                    loading={downloadingId === active.genericId}
                    loadingLabel="Download"
                    onPress={() => download(active)}
                  />
                  <AppButton
                    label="Remove"
                    variant="outlined"
                    size="small"
                    color="#d32f2f"
                    startIcon={ICONS.delete}
                    disabled={!canRemove}
                    onPress={() => setConfirmRemove(true)}
                  />
                </View>
                {!canRemove && (
                  <Text className="mt-1.5 text-[11.5px]" style={{ color: C.faint }}>
                    The BotsPlanet default can&apos;t be removed
                  </Text>
                )}
              </View>
            </View>
          ) : (
            <Text className="text-[13px]" style={{ color: C.muted }}>
              No company template found.
            </Text>
          )}

          <View className="my-6 h-px" style={{ backgroundColor: C.border }} />

          <SectionLabel className="mb-3">Upload a new version</SectionLabel>
          <View className="flex-row flex-wrap items-center gap-3">
            <Pressable accessibilityRole="button" accessibilityLabel="Company template file" disabled={uploading} onPress={chooseFile}>
              <View
                className="h-9 flex-row items-center gap-1.5 rounded-lg border border-dashed px-3"
                style={{ borderColor: `${C.primary}80`, opacity: uploading ? 0.5 : 1 }}>
                <Icon name={ICONS.add} size={18} color={C.primary} />
                <Text className="text-[13.5px] font-semibold" style={{ color: C.primary }}>
                  Upload new
                </Text>
              </View>
            </Pressable>
            {file && <SelectedFile file={file} checking={checking} check={check} onClear={clearFile} disabled={uploading} />}
            <SaveButton label="Make active" loading={uploading} loadingLabel="Activating..." disabled={!check?.ok || checking} onClick={makeActive} />
          </View>
          {fileError ? (
            <Text accessibilityRole="alert" className="mt-2 text-[12.5px]" style={{ color: C.red }}>
              {fileError}
            </Text>
          ) : null}
          {!file && !fileError && (
            <Text className="mt-2 text-[12px]" style={{ color: C.faint }}>
              A Word file (.docx), up to 25 MB. It&apos;s checked as soon as you choose it.
            </Text>
          )}
          {check && (
            <View className="mt-4">
              <GenericCheckResult check={check} />
            </View>
          )}
        </View>

        <View
          className="border-t p-4 sm:p-6 md:min-w-[300px] md:flex-1 md:border-l md:border-t-0"
          style={{ backgroundColor: `${C.indigo}0a`, borderColor: `${C.indigo}1a` }}>
          <GenericHelp />
        </View>
      </View>

      <View className="rounded-[14px] border bg-white p-4 sm:p-5" style={{ borderColor: C.border }}>
        <SectionLabel className="mb-3.5">Version history</SectionLabel>
        {loading ? (
          <View>
            <Skeleton />
            <Skeleton />
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
            <View className="min-w-[740px] flex-1">
              <View className="flex-row border-b px-2 py-2" style={{ borderColor: C.border }}>
                {HISTORY_COLUMNS.map((h) => (
                  <Text key={h.label} className={`text-[10px] font-bold uppercase tracking-[0.6px] ${h.className}`} style={{ color: C.muted }}>
                    {h.label}
                  </Text>
                ))}
              </View>
              {rows.map((row) => {
                const isDefault = row.source === 'planet_default';
                return (
                  <View key={row.genericId} className="flex-row items-center border-b px-2 py-1.5" style={{ borderColor: C.border }}>
                    <Text className="w-[90px] text-[12.5px] font-bold" style={{ color: C.ink }}>
                      {genericVersionLabel(row)}
                    </Text>
                    <Text className="flex-[1.2] text-[12.5px]" style={{ color: C.ink }}>
                      {GENERIC_SOURCE_LABELS[row.source] || row.source}
                    </Text>
                    <View className="w-[140px]">
                      <StatusChip table={GENERIC_STATUS} status={row.status} />
                    </View>
                    <Text className="w-[120px] text-[12.5px]" style={{ color: C.muted }}>
                      {isDefault ? '—' : formatDate(row.uploadedAt)}
                    </Text>
                    <Text numberOfLines={1} className="flex-1 text-[12.5px]" style={{ color: C.muted }}>
                      {isDefault ? '—' : row.uploadedByName || '—'}
                    </Text>
                    <View className="w-[150px] flex-row justify-end">
                      <RowAction label={`Preview ${row.fileName}`} icon={ICONS.eye} onPress={() => setPreviewRow(row)} />
                      <RowAction
                        label={row.isActive ? `${row.fileName} is already active` : `Make ${row.fileName} active`}
                        icon={ICONS.makeActive}
                        disabled={row.isActive}
                        onPress={() => setActivateRow(row)}
                      />
                      <RowAction label={`Download ${row.fileName}`} icon={ICONS.download} busy={downloadingId === row.genericId} onPress={() => download(row)} />
                      <RowAction
                        label={
                          isDefault
                            ? "The BotsPlanet default can't be deleted"
                            : row.isActive
                              ? 'Make another version active first'
                              : `Delete ${row.fileName}`
                        }
                        color={C.red}
                        icon={ICONS.delete}
                        disabled={isDefault || row.isActive}
                        onPress={() => setDeleteRow(row)}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        )}
      </View>

      <GenericPreviewDrawer
        row={previewRow}
        getPreview={getPreview}
        onClose={() => setPreviewRow(null)}
        onDownload={download}
        downloading={!!previewRow && downloadingId === previewRow.genericId}
      />
      <ActivateGenericDialog row={activateRow} onClose={() => setActivateRow(null)} onActivated={onActivated} />

      <ConfirmDialog
        open={confirmRemove}
        title="Remove the company template?"
        message="Documents will use the BotsPlanet default look again."
        confirmLabel="Remove"
        confirmColor="error"
        busy={removing}
        onConfirm={removeActive}
        onClose={() => setConfirmRemove(false)}
      />
      <ConfirmDialog
        open={!!deleteRow}
        title={deleteRow ? `Delete ${genericVersionLabel(deleteRow)}?` : ''}
        message={deleteRow ? `${deleteRow.fileName} is removed from the version history for good.` : ''}
        confirmLabel="Delete"
        confirmColor="error"
        busy={deleting}
        onConfirm={deleteVersion}
        onClose={() => setDeleteRow(null)}
      />
    </View>
  );
}
