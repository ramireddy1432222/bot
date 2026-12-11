import { createElement, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/form-controls';
import SaveButton from '@/components/ui/save-button';
import { openDownloaded, type DownloadedFile } from '@/lib/api-download';
import { docIntelAdminApi, type Raw } from '@/lib/doc-intel/api';

import { C, FailureList, GENERIC_SOURCE_LABELS, failedCheck, genericVersionLabel, messageOf, type CheckResult } from './doc-intel-shared';
import { DialogActions, DialogContent, DialogFrame, DialogTitle, ICONS, Icon } from './doc-intel-ui';

export type GenericRow = {
  genericId: string;
  fileName: string;
  source: string;
  versionNo?: number | null;
  isActive?: boolean;
  status?: string;
  uploadedAt?: string | null;
  uploadedByName?: string | null;
};

export type GetPreview = (row: GenericRow) => Promise<DownloadedFile>;

const STEPS = [
  {
    title: 'Mark where the document goes',
    body: "Put the body slot in a content control tagged body. Every document's sections are printed there.",
  },
  {
    title: 'Mark the fields to fill in',
    body: 'Put each field in a content control tagged blank:<key>, for example blank:client_name. The keys title, author, date, document_number and version are filled in automatically.',
  },
  {
    title: 'Number the headings',
    body: 'Link heading styles 1 to N to one multilevel list, so sections and sub-sections number themselves.',
  },
  {
    title: 'Keep the body slot in the main text',
    body: 'Not inside a table, a text box, a header or a footer.',
  },
];

const DOT = 24;

export function GenericHelp() {
  return (
    <View>
      <View className="mb-4 flex-row items-center gap-2">
        <Icon name={ICONS.help} size={19} color={C.indigo} />
        <Text accessibilityRole="header" className="text-[13.5px] font-bold" style={{ color: C.navy }}>
          How to prepare your company template
        </Text>
      </View>
      <View>
        {STEPS.map((step, i) => (
          <View key={step.title} className="relative flex-row gap-3 pb-4">
            {i < STEPS.length - 1 && (
              <View className="absolute" style={{ left: DOT / 2 - 1, top: DOT + 4, bottom: 4, width: 2, backgroundColor: `${C.indigo}40` }} />
            )}
            <View
              className="items-center justify-center rounded-full bg-white"
              style={{ width: DOT, height: DOT, borderWidth: 1.5, borderColor: `${C.indigo}40` }}>
              <Text className="text-[11.5px] font-extrabold" style={{ color: C.indigo }}>
                {i + 1}
              </Text>
            </View>
            <View className="min-w-0 flex-1 pt-0.5">
              <Text className="text-[13px] font-bold" style={{ color: C.ink }}>
                {step.title}
              </Text>
              <Text className="mt-0.5 text-[12.5px] leading-[19px]" style={{ color: C.muted }}>
                {step.body}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View className="flex-row gap-2 rounded-lg border bg-white p-3" style={{ borderColor: `${C.indigo}1f` }}>
        <Icon name={ICONS.lightbulb} size={17} color={C.amber} />
        <Text className="min-w-0 flex-1 text-[12px] leading-[18px]" style={{ color: C.slate }}>
          Starting from scratch? Download the BotsPlanet default from the version history and edit it in Word.
        </Text>
      </View>
    </View>
  );
}

const Label = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <Text className={`text-[10.5px] font-bold uppercase tracking-[0.6px] ${className}`} style={{ color: C.faint }}>
    {children}
  </Text>
);

const Pill = ({ label, color, bg, border }: { label: string; color: string; bg: string; border?: string }) => (
  <View className="h-[22px] justify-center rounded-full px-2" style={{ backgroundColor: bg, borderWidth: border ? 1 : 0, borderColor: border }}>
    <Text className="text-[11.5px] font-semibold" style={{ color }}>
      {label}
    </Text>
  </View>
);

export function GenericStructureSummary({ structure }: { structure: Raw | null | undefined }) {
  if (!structure) return null;
  const blanks: Raw[] = structure.blanks || [];
  const blocks: Raw[] = structure.blocks || [];
  return (
    <View className="gap-2.5">
      <Text className="text-[12.5px]" style={{ color: C.ink }}>
        Headings numbered to level {structure.headingLevels}
        {structure.hasToc ? ' · has a table of contents' : ''}
      </Text>
      {blanks.length > 0 && (
        <View>
          <Label className="mb-1">Fields</Label>
          <View className="flex-row flex-wrap gap-1.5">
            {blanks.map((b) => (
              <Pill
                key={`${b.blockId}:${b.key}`}
                label={b.autoFilled ? `${b.label || b.key} · auto` : b.label || b.key}
                color={b.autoFilled ? C.slate : C.indigo}
                bg={b.autoFilled ? C.slateBg : `${C.indigo}12`}
              />
            ))}
          </View>
        </View>
      )}
      {blocks.length > 0 && (
        <View>
          <Label className="mb-1">Blocks</Label>
          <View className="flex-row flex-wrap gap-1.5">
            {blocks.map((b) => (
              <Pill key={b.blockId} label={b.label || b.blockId} color={C.ink} bg={C.surface} border={C.border} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

export function GenericCheckResult({ check }: { check: CheckResult | null }) {
  if (!check) return null;
  return (
    <View className="gap-3">
      {check.ok && (
        <View className="flex-row items-center gap-1.5">
          <Icon name={ICONS.checkCircle} size={18} color={C.green} />
          <Text className="text-[13px] font-bold" style={{ color: C.green }}>
            Looks good
          </Text>
        </View>
      )}
      <FailureList errors={check.failures || []} warnings={check.warnings || []} />
      {check.structure && (
        <View className="rounded-lg border p-3.5" style={{ backgroundColor: C.surface, borderColor: C.border }}>
          <Label className="mb-2">What we found in this file</Label>
          <GenericStructureSummary structure={check.structure} />
        </View>
      )}
    </View>
  );
}

const A4 = 297 / 210;

export function CoverThumbnail({ row, onOpen, width = 116 }: { row: GenericRow; onOpen: () => void; width?: number }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Open the preview of ${row.fileName}`} onPress={onOpen}>
      {({ pressed }) => (
        <View
          className="overflow-hidden rounded-md border bg-white"
          style={{
            width,
            height: Math.round(width * A4),
            borderColor: C.border,
            boxShadow: '0 0 2px rgba(15,23,42,.06), 0 10px 24px -10px rgba(15,23,42,.28)',
            transform: [{ translateY: pressed ? -2 : 0 }],
          }}>
          <View className="flex-1 gap-1.5 p-3">
            <View className="mb-1.5 h-1.5 w-[55%] rounded" style={{ backgroundColor: `${C.indigo}33` }} />
            {[92, 100, 84, 96, 70].map((w, i) => (
              <View key={i} className="h-1 rounded" style={{ width: `${w}%`, backgroundColor: C.slateBg }} />
            ))}
            <View className="mb-2 mt-auto self-center">
              <Icon name={ICONS.doc} size={26} color={C.border} />
            </View>
          </View>
          {pressed && (
            <View className="absolute inset-0 items-center justify-center" style={{ backgroundColor: 'rgba(10,22,40,.38)' }}>
              <Icon name={ICONS.eye} size={26} color="#fff" />
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

const previewName = (row: GenericRow) => `${row.fileName.replace(/\.[^.]+$/, '')} ${genericVersionLabel(row)}.pdf`;

export function GenericPreviewDrawer({
  row,
  getPreview,
  onClose,
  onDownload,
  downloading,
}: {
  row: GenericRow | null;
  getPreview: GetPreview;
  onClose: () => void;
  onDownload: (row: GenericRow) => void;
  downloading: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [result, setResult] = useState<{ row: GenericRow; file?: DownloadedFile; error?: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const [shownRow, setShownRow] = useState(row);
  if (row !== shownRow) {
    setShownRow(row);
    setResult(null);
  }

  useEffect(() => {
    if (!row) return undefined;
    let cancelled = false;
    getPreview(row)
      .then((file) => !cancelled && setResult({ row, file }))
      .catch((e) => !cancelled && setResult({ row, error: messageOf(e) || "The preview couldn't be made." }));
    return () => {
      cancelled = true;
    };
  }, [row, getPreview]);

  const current = result && result.row === row ? result : null;
  const file = current?.file ?? null;
  const error = current?.error ?? '';
  const inline = Platform.OS === 'web' && file && !file.link;

  const openFile = async () => {
    if (!row || !file) return;
    setOpening(true);
    try {
      await openDownloaded(file, previewName(row), 'open');
    } catch (e) {
      setResult({ row, error: messageOf(e) || "The preview couldn't be made." });
    } finally {
      setOpening(false);
    }
  };

  const downloadButton = row && (
    <AppButton label="Download" variant="outlined" size="small" startIcon={ICONS.download} loading={downloading} loadingLabel="Download" onPress={() => onDownload(row)} />
  );

  return (
    <Modal visible={!!row} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 flex-row justify-end">
        <Pressable accessibilityLabel="Close preview" onPress={onClose} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.4)' }} />
        {row && (
          <View className="h-full w-full bg-white md:w-[780px]" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
            <View className="flex-row items-center gap-3 border-b px-5 py-3.5" style={{ borderColor: C.border }}>
              <View className="h-9 w-9 items-center justify-center rounded-[10px]" style={{ backgroundColor: C.blueBg }}>
                <Icon name={ICONS.doc} size={19} color={C.primary} />
              </View>
              <View className="min-w-0 flex-1">
                <Text numberOfLines={1} className="text-[14.5px] font-bold" style={{ color: C.navy }}>
                  {row.fileName}
                </Text>
                <Text className="text-[12px]" style={{ color: C.muted }}>
                  {GENERIC_SOURCE_LABELS[row.source] || row.source} · {genericVersionLabel(row)}
                </Text>
              </View>
              {downloadButton}
              <Pressable accessibilityRole="button" accessibilityLabel="Close preview" hitSlop={8} onPress={onClose}>
                <Icon name={ICONS.close} size={20} color={C.slate} />
              </Pressable>
            </View>

            <View className="min-h-0 flex-1 items-center justify-center" style={{ backgroundColor: C.slateBg }}>
              {inline ? (
                createElement('iframe', {
                  title: `Preview of ${row.fileName}`,
                  src: `${file.uri}#navpanes=0&view=FitH`,
                  style: { width: '100%', height: '100%', border: 0, display: 'block' },
                })
              ) : file ? (
                <View className="items-center gap-3 px-6">
                  <Icon name={ICONS.doc} size={34} color={C.faint} />
                  <Text className="text-center text-[13.5px]" style={{ color: C.ink }}>
                    The preview of {row.fileName} is ready.
                  </Text>
                  <AppButton label="Open preview" startIcon={ICONS.eye} loading={opening} loadingLabel="Opening…" onPress={openFile} />
                </View>
              ) : error ? (
                <View className="max-w-[380px] items-center px-6">
                  <View className="mb-2">
                    <Icon name={ICONS.error} size={30} color={C.faint} />
                  </View>
                  <Text accessibilityRole="alert" className="mb-4 text-center text-[13.5px]" style={{ color: C.ink }}>
                    {error}
                  </Text>
                  {downloadButton}
                </View>
              ) : (
                <View className="items-center gap-2.5">
                  <ActivityIndicator size="small" color={C.primary} />
                  <Text className="text-[13px]" style={{ color: C.muted }}>
                    Preparing the preview…
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

export function ActivateGenericDialog({
  row,
  onClose,
  onActivated,
}: {
  row: GenericRow | null;
  onClose: () => void;
  onActivated: (row: GenericRow) => void;
}) {
  const [checked, setChecked] = useState<{ row: GenericRow; check: CheckResult } | null>(null);
  const [activating, setActivating] = useState(false);
  const [shownRow, setShownRow] = useState(row);
  if (row !== shownRow) {
    setShownRow(row);
    setChecked(null);
  }

  useEffect(() => {
    if (!row) return undefined;
    let cancelled = false;
    docIntelAdminApi.generics
      .validateActivation(row.genericId)
      .then((result) => !cancelled && setChecked({ row, check: result as CheckResult }))
      .catch((e) => !cancelled && setChecked({ row, check: failedCheck(e) }));
    return () => {
      cancelled = true;
    };
  }, [row]);

  const check = checked && checked.row === row ? checked.check : null;

  const activate = async () => {
    if (!row) return;
    setActivating(true);
    try {
      const activeRow = (await docIntelAdminApi.generics.activate(row.genericId)) as GenericRow | null;
      onActivated(activeRow || row);
    } catch (e) {
      setChecked({ row, check: failedCheck(e) });
    } finally {
      setActivating(false);
    }
  };

  return (
    <DialogFrame open={!!row} onClose={activating ? undefined : onClose} maxWidth="sm">
      {row && (
        <>
          <DialogTitle>
            Make {GENERIC_SOURCE_LABELS[row.source] || row.source} · {genericVersionLabel(row)} active?
          </DialogTitle>
          <DialogContent>
            <Text className="mb-4 text-[13.5px] leading-5" style={{ color: C.muted }}>
              Open drafts will use this look at their next print. Submitted documents keep theirs.
            </Text>
            {check ? (
              <GenericCheckResult check={check} />
            ) : (
              <View className="flex-row items-center gap-2">
                <ActivityIndicator size="small" color={C.muted} />
                <Text className="text-[13px]" style={{ color: C.muted }}>
                  Checking this version…
                </Text>
              </View>
            )}
          </DialogContent>
          <DialogActions>
            <AppButton label="Cancel" variant="text" disabled={activating} onPress={onClose} />
            <SaveButton label="Make active" loading={activating} loadingLabel="Activating..." disabled={!check?.ok} onClick={activate} />
          </DialogActions>
        </>
      )}
    </DialogFrame>
  );
}
