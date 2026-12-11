import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import type * as XLSXStyleModule from 'xlsx-js-style';

import OrgCapabilityOffBadge from '@/components/capabilities/org-capability-off-badge';
import { ListGroup, useNotice } from '@/components/ui/admin-panels';
import AiAssistTextField from '@/components/ui/ai-assist-text-field';
import { useConfirm, type AskConfirm } from '@/components/ui/confirm-dialog';
import { AppButton, Card, Chip, SelectField, TextField, type SelectOption } from '@/components/ui/form-controls';
import { icon, type IconName } from '@/components/ui/icon';
import SaveButton from '@/components/ui/save-button';
import { api } from '@/lib/api';
import { pickFile, readFileBytes, saveBinaryFile } from '@/lib/file-transfer';
import { setLeaveGuard } from '@/lib/leave-guard';

type Id = string | number;
type Source = 'master' | 'user';
type Severity = 'success' | 'warning' | 'error';
type Capability = { id: Id; name: string; description: string };
type CapGroup = { id: Id; name: string; department: string; source: Source; capabilities: Capability[]; isNew?: boolean };
type FeatureSpec = { _id: string; name: string };
type Department = { _id?: string; departmentName: string };
type ApiCapGroup = { _id?: string; name?: string; department?: string; source?: string; capabilities?: { _id?: string; name?: string; description?: string; department?: string }[] };
type ApiCapDoc = { features?: unknown[]; capGroups?: ApiCapGroup[] };

const CAP_ACCENT = '#16a34a';
const BP_BORDER = '#e2e8f0';
const PAGE_BG = '#F5F4FB';
const DANGER = '#dc2626';
const UNSAVED_MESSAGE = 'Your capability changes have not been saved yet. If you leave now, they will be lost.';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const UPLOAD_TYPES = Platform.select({ web: ['.xlsx', '.xls', '.csv'], default: [XLSX_MIME, 'application/vnd.ms-excel', 'text/csv', 'text/comma-separated-values', 'application/csv'] });
const TEMPLATE_ROWS = [
  ['Group Name', 'Capability', 'Description', 'Department'],
  ['e.g. Financial Reporting', 'Budget Forecasting', 'Monthly budget vs actual spend', 'Finance'],
  ['e.g. Financial Reporting', 'Cost Analysis', 'Quarterly cost breakdown by category', 'Finance'],
  ['e.g. Operations', 'Inventory Control', 'Track and manage stock levels', 'Operations'],
];
const HEADER_STYLE = { fill: { patternType: 'solid', fgColor: { rgb: '185FA5' } }, font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 11 }, alignment: { horizontal: 'center', vertical: 'center' } };

const ICONS = {
  group: icon('puzzlepiece.extension', 'extension'), add: icon('plus', 'add'), delete: icon('trash', 'delete'),
  edit: icon('pencil', 'edit'), check: icon('checkmark', 'check'), back: icon('arrow.left', 'arrow_back'),
  download: icon('square.and.arrow.down', 'download'), upload: icon('square.and.arrow.up', 'upload_file'),
  department: icon('building.2', 'apartment'), layers: icon('square.3.layers.3d', 'layers'), search: icon('magnifyingglass', 'search'),
  close: icon('xmark', 'close'), checked: icon('checkmark.square.fill', 'check_box'), unchecked: icon('square', 'check_box_outline_blank'),
};

const panel = { borderRadius: 16, borderWidth: 1.5, borderColor: BP_BORDER, boxShadow: '0 2px 12px #0a162808', backgroundColor: '#fff', overflow: 'hidden' as const };
const headerBar = { gap: 10, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: `${CAP_ACCENT}0F`, borderBottomWidth: 1, borderBottomColor: `${CAP_ACCENT}20` };

function styleHeaders(XLSXStyle: typeof XLSXStyleModule, ws: XLSXStyleModule.WorkSheet, numCols: number) {
  for (let c = 0; c < numCols; c++) {
    const cell = ws[XLSXStyle.utils.encode_cell({ r: 0, c })] as (XLSXStyleModule.CellObject & { s?: typeof HEADER_STYLE }) | undefined;
    if (cell) cell.s = HEADER_STYLE;
  }
}

let capId = 900;
const uid = () => ++capId;

const useIsXs = () => useWindowDimensions().width < 600;

function SourceBadge({ source }: { source: Source }) {
  const isMaster = source === 'master';
  const color = isMaster ? '#7c3aed' : CAP_ACCENT;
  return (
    <View accessibilityLabel={isMaster ? 'Copied from master template' : 'Added by you'} className="items-center justify-center" style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: `${color}1F` }}>
      <Text style={{ fontSize: 10.5, fontWeight: '700', color }}>{isMaster ? 'P' : 'U'}</Text>
    </View>
  );
}

const IconTile = () => (
  <View className="items-center justify-center" style={{ width: 30, height: 30, borderRadius: 7, backgroundColor: CAP_ACCENT }}><SymbolView name={ICONS.group} size={16} tintColor="#fff" /></View>
);

const IconBtn = ({ iconName, label, color, bg, onPress }: { iconName: IconName; label: string; color: string; bg?: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress} className="items-center justify-center hover:opacity-80" style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: bg ?? 'transparent' }}>
    <SymbolView name={iconName} size={18} tintColor={color} />
  </Pressable>
);

function groupByDept(items: CapGroup[]) {
  const map = new Map<string, CapGroup[]>();
  items.forEach((item) => {
    const dept = item.department?.trim() || 'No Department';
    if (!map.has(dept)) map.set(dept, []);
    map.get(dept)!.push(item);
  });
  return [...map.entries()].sort(([a], [b]) => (a === 'No Department' ? 1 : b === 'No Department' ? -1 : a.localeCompare(b)));
}

const departmentMenuItems = (departments: Department[]): SelectOption[] => departments.map((d) => ({ value: d.departmentName, label: d.departmentName }));

type GroupCardProps = { group: CapGroup; onChange: (patch: Partial<CapGroup>) => void; onRemove: () => void; departments: Department[]; readOnly: boolean; askConfirm: AskConfirm };

function GroupCard({ group, onChange, onRemove, departments, readOnly, askConfirm }: GroupCardProps) {
  const isXs = useIsXs();
  const [isNameEditing, setIsNameEditing] = useState(!readOnly && !!group.isNew);
  const [editingIds, setEditingIds] = useState<Set<Id>>(new Set());

  const startEdit = (id: Id) => setEditingIds((prev) => new Set([...prev, id]));
  const stopEdit = (id: Id) => setEditingIds((prev) => { const n = new Set(prev); n.delete(id); return n; });

  const addCap = () => {
    const newId = uid();
    onChange({ capabilities: [{ id: newId, name: '', description: '' }, ...group.capabilities] });
    setEditingIds((prev) => new Set([...prev, newId]));
  };
  const setCap = (cid: Id, patch: Partial<Capability>) => onChange({ capabilities: group.capabilities.map((c) => (c.id === cid ? { ...c, ...patch } : c)) });
  const removeCap = (cid: Id) => { stopEdit(cid); onChange({ capabilities: group.capabilities.filter((c) => c.id !== cid) }); };
  const askDelete = (c: Capability) => askConfirm('Delete Capability?', `Delete "${c.name || 'this capability'}"?`, () => removeCap(c.id), 'Delete', 'error');

  const deptOptions: SelectOption[] = [
    { value: '', label: 'None' },
    ...departmentMenuItems(departments),
    ...(group.department && !departments.some((d) => d.departmentName === group.department) ? [{ value: group.department, label: group.department }] : []),
  ];

  const capName = (c: Capability, oneLine: boolean) => (
    <View className="min-w-0 flex-row items-center" style={{ gap: 8, flex: oneLine ? 1.5 : undefined }}>
      <Text numberOfLines={oneLine ? 1 : undefined} className="shrink" style={{ fontSize: 13, fontWeight: '500', color: c.name ? '#0f172a' : '#94a3b8' }}>{c.name || 'Untitled'}</Text>
      <OrgCapabilityOffBadge name={c.name} />
    </View>
  );

  return (
    <View style={panel}>
      <View className={`flex-row items-center ${isXs ? 'flex-wrap' : ''}`} style={headerBar}>
        <IconTile />
        {readOnly && <SourceBadge source={group.source} />}
        <View style={{ flex: 1, minWidth: 120 }}>
          {isNameEditing && !readOnly ? (
            <TextField autoFocus value={group.name} placeholder="Group name (e.g. Financial Reporting)" onChangeText={(name) => onChange({ name })} />
          ) : (
            <Text numberOfLines={1} onPress={() => !readOnly && setIsNameEditing(true)} style={{ fontSize: 15, fontWeight: '700', color: group.name ? '#16223f' : 'rgba(22,34,63,0.4)', fontStyle: group.name ? 'normal' : 'italic' }}>
              {group.name || 'Group name…'}
            </Text>
          )}
        </View>
        {!readOnly && (
          <IconBtn iconName={isNameEditing ? ICONS.check : ICONS.edit} label={isNameEditing ? 'Done' : 'Edit group name'} color={isNameEditing ? CAP_ACCENT : '#64748b'}
            bg={isNameEditing ? `${CAP_ACCENT}14` : undefined} onPress={() => setIsNameEditing((v) => !v)} />
        )}
        {readOnly ? (
          !!group.department && (
            <View className="flex-row items-center" style={{ gap: 4, height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#dbeafe' }}>
              <SymbolView name={ICONS.department} size={12} tintColor="#1d4ed8" />
              <Text style={{ fontSize: 11.5, color: '#1d4ed8' }}>{group.department}</Text>
            </View>
          )
        ) : (
          <View style={{ minWidth: 160 }}><SelectField title="Department" placeholder="Department" value={group.department || ''} options={deptOptions} onChange={(department) => onChange({ department })} /></View>
        )}
        <Chip label={`${group.capabilities.length} capabilities`} color={CAP_ACCENT} backgroundColor={`${CAP_ACCENT}18`} bold height={24} fontSize={11} />
        {!readOnly && <IconBtn iconName={ICONS.delete} label="Remove group" color={DANGER} onPress={onRemove} />}
      </View>

      {!isXs && group.capabilities.length > 0 && (
        <View className="flex-row" style={{ gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
          {['Capability', 'Description'].map((label, i) => (
            <Text key={label} className="font-bold uppercase text-[#64748b]" style={{ flex: i ? 2.5 : 1.5, fontSize: 11, letterSpacing: 0.4 }}>{label}</Text>
          ))}
          <View style={{ width: 72 }} />
        </View>
      )}

      <View style={{ paddingHorizontal: 16, paddingTop: group.capabilities.length > 0 ? 4 : 16, paddingBottom: 16 }}>
        {group.capabilities.length === 0 && <Text style={{ fontSize: 13, color: '#94a3b8', marginBottom: 12 }}>{readOnly ? 'No capabilities in this group.' : 'No capabilities yet. Click "+ Add capability" to begin.'}</Text>}

        <View style={{ gap: 4 }}>
          {group.capabilities.map((c) => {
            const isEditing = !readOnly && editingIds.has(c.id);
            const rowStyle = { borderRadius: 8, backgroundColor: isEditing ? `${CAP_ACCENT}0A` : 'transparent', padding: isXs ? 8 : 4 };

            if (isXs) {
              return (
                <View key={c.id} style={[rowStyle, { gap: 8 }]}>
                  {isEditing ? (
                    <>
                      <TextField autoFocus accessibilityLabel="Capability" value={c.name} placeholder="e.g. Budget forecasting" onChangeText={(name) => setCap(c.id, { name })} />
                      <AiAssistTextField multiline fieldType="product_description" fieldLabel="Capability description" context={{ Capability: c.name }} subjectKey="Capability"
                        accessibilityLabel="Description" value={c.description} placeholder="What it does" onChangeText={(description) => setCap(c.id, { description })} />
                      <View className="flex-row" style={{ gap: 8 }}>
                        <IconBtn iconName={ICONS.check} label="Done" color={CAP_ACCENT} bg={`${CAP_ACCENT}14`} onPress={() => stopEdit(c.id)} />
                        <IconBtn iconName={ICONS.delete} label="Delete" color={DANGER} bg="rgba(220,38,38,0.07)" onPress={() => askDelete(c)} />
                      </View>
                    </>
                  ) : (
                    <View className="flex-row items-start" style={{ gap: 8 }}>
                      <View className="flex-1">
                        {capName(c, false)}
                        {!!c.description && <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{c.description}</Text>}
                      </View>
                      {!readOnly && <IconBtn iconName={ICONS.edit} label="Edit" color={CAP_ACCENT} onPress={() => startEdit(c.id)} />}
                    </View>
                  )}
                </View>
              );
            }

            return (
              <View key={c.id} className="flex-row items-center" style={[rowStyle, { gap: 8 }]}>
                {isEditing ? (
                  <>
                    <View style={{ flex: 1.5 }}><TextField autoFocus value={c.name} placeholder="e.g. Budget forecasting" onChangeText={(name) => setCap(c.id, { name })} /></View>
                    <View style={{ flex: 2.5 }}><TextField multiline rows={1} value={c.description} placeholder="What it does" onChangeText={(description) => setCap(c.id, { description })} /></View>
                    <View className="flex-row justify-center" style={{ gap: 4, width: 72 }}>
                      <IconBtn iconName={ICONS.check} label="Done editing" color={CAP_ACCENT} bg={`${CAP_ACCENT}14`} onPress={() => stopEdit(c.id)} />
                      <IconBtn iconName={ICONS.delete} label="Delete capability" color={DANGER} bg="rgba(220,38,38,0.07)" onPress={() => askDelete(c)} />
                    </View>
                  </>
                ) : (
                  <>
                    {capName(c, true)}
                    <Text numberOfLines={1} style={{ flex: 2.5, fontSize: 13, color: c.description ? '#64748b' : '#cbd5e1' }}>{c.description || '—'}</Text>
                    <View className="items-center" style={{ width: 72 }}>{!readOnly && <IconBtn iconName={ICONS.edit} label="Edit capability" color="#64748b" onPress={() => startEdit(c.id)} />}</View>
                  </>
                )}
              </View>
            );
          })}
        </View>

        {!readOnly && <View className="flex-row" style={{ marginTop: 12 }}><AppButton label="Add capability" variant="outlined" size="small" color={CAP_ACCENT} startIcon={ICONS.add} onPress={addCap} /></View>}
      </View>
    </View>
  );
}

export default function CapabilitiesPage({ apiBase = '/planet' }: { apiBase?: string }) {
  const isAdmin = apiBase === '/admin';
  const deptListPath = isAdmin ? '/admin/tenant-departments' : '/planet/departments';

  const isMobile = useIsXs();
  const [featureSpecs, setFeatureSpecs] = useState<FeatureSpec[]>([]);
  const [features, setFeatures] = useState<string[]>([]);
  const [capGroups, setCapGroups] = useState<CapGroup[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingGroupId, setViewingGroupId] = useState<Id | null>(null);
  const [askConfirm, confirmDialog] = useConfirm();
  const [notify, noticeBanner] = useNotice();

  const snapshot = JSON.stringify({ features, capGroups: capGroups.map(({ isNew: _isNew, ...g }) => g) });
  const [baseline, setBaseline] = useState(snapshot);
  const [rebase, setRebase] = useState(false);
  if (rebase) { setRebase(false); setBaseline(snapshot); }
  const dirty = snapshot !== baseline;
  const resetBaseline = useCallback(() => setRebase(true), []);

  useEffect(() => {
    if (!dirty) return;
    const removeGuard = setLeaveGuard((proceed) => {
      askConfirm('Unsaved changes', UNSAVED_MESSAGE, proceed, 'Leave without saving', 'error', 'Keep editing');
      return true;
    });
    if (Platform.OS !== 'web' || typeof window === 'undefined') return removeGuard;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => { removeGuard(); window.removeEventListener('beforeunload', onBeforeUnload); };
  }, [dirty, askConfirm]);

  const showMsg = (message: string, severity: Severity = 'success') => notify({ text: message, error: severity !== 'success', ms: 4000 });

  const loadCapabilities = useCallback(() => {
    api.request<{ data?: ApiCapDoc | ApiCapDoc[] }>({ method: 'get', url: `${apiBase}/capabilities` }).then((r) => {
      let doc = r.data?.data;
      if (Array.isArray(doc)) doc = doc[0];
      if (!doc) { resetBaseline(); return; }
      if (Array.isArray(doc.features)) setFeatures(doc.features.map((f) => String(f)));
      if (Array.isArray(doc.capGroups)) {
        setCapGroups(doc.capGroups.map((g) => ({
          id: String(g._id || uid()), name: g.name || '', department: g.department || g.capabilities?.[0]?.department || '', source: g.source === 'master' ? 'master' : 'user',
          capabilities: (g.capabilities || []).map((c) => ({ id: String(c._id || uid()), name: c.name || '', description: c.description || '' })),
        })));
      }
      resetBaseline();
    }).catch(() => {});
  }, [apiBase, resetBaseline]);

  useEffect(() => { loadCapabilities(); }, [loadCapabilities]);

  useEffect(() => { api.request<{ data?: FeatureSpec[] }>({ method: 'get', url: '/planet/feature-specs' }).then((r) => setFeatureSpecs(r.data.data || [])).catch(() => {}); }, []);
  useEffect(() => { api.request<{ data?: unknown }>({ method: 'get', url: deptListPath }).then((r) => setDepartments(Array.isArray(r.data?.data) ? (r.data.data as Department[]) : [])).catch(() => {}); }, [deptListPath]);

  if (!isMobile && !viewingGroupId && capGroups.length > 0) setViewingGroupId(capGroups[0].id);

  const isOn = (id: Id) => features.includes(String(id));
  const toggle = (id: Id) => setFeatures((prev) => (isOn(id) ? prev.filter((f) => f !== String(id)) : [...prev, String(id)]));

  const mergedDepartments: Department[] = isAdmin
    ? [...new Set([...departments.map((d) => d.departmentName), ...capGroups.map((g) => g.department).filter(Boolean)])].map((name) => departments.find((d) => d.departmentName === name) || { departmentName: name })
    : departments;

  const addGroup = () => {
    const newId = uid();
    setCapGroups((prev) => [{ id: newId, name: '', department: '', source: 'user', capabilities: [], isNew: true }, ...prev]);
    setViewingGroupId(newId);
  };
  const updateGroup = (id: Id, patch: Partial<CapGroup>) => setCapGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const removeGroup = (id: Id) => {
    setCapGroups((prev) => prev.filter((g) => g.id !== id));
    if (viewingGroupId === id) setViewingGroupId(null);
  };

  const handleDownloadTemplate = async () => {
    const XLSXStyle = await import('xlsx-js-style');
    const ws = XLSXStyle.utils.aoa_to_sheet(TEMPLATE_ROWS);
    ws['!cols'] = [{ wch: 24 }, { wch: 24 }, { wch: 38 }, { wch: 18 }];
    styleHeaders(XLSXStyle, ws, 4);
    const wb = XLSXStyle.utils.book_new();
    XLSXStyle.utils.book_append_sheet(wb, ws, 'Capabilities');
    const buf: ArrayBuffer = XLSXStyle.write(wb, { bookType: 'xlsx', type: 'array' });
    await saveBinaryFile('capabilities_template.xlsx', buf, { mimeType: Platform.OS === 'web' ? 'application/octet-stream' : XLSX_MIME, uti: 'org.openxmlformats.spreadsheetml.sheet' })
      .catch((err: unknown) => showMsg(err instanceof Error ? err.message : 'Failed to save the template.', 'error'));
  };

  const handleUpload = async () => {
    const file = await pickFile(UPLOAD_TYPES);
    if (!file) return;
    const XLSX = await import('xlsx');
    try {
      const wb = XLSX.read(await readFileBytes(file), { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1 });

      if (rows.length < 2) { showMsg('File has no data rows.', 'warning'); return; }

      const header = rows[0].map((h) => String(h).trim().toLowerCase());
      const grpIdx = header.findIndex((h) => h === 'group name');
      const capIdx = header.findIndex((h) => h === 'capability');
      const descIdx = header.findIndex((h) => h === 'description');
      const deptIdx = header.findIndex((h) => h === 'department');

      if (grpIdx === -1 || capIdx === -1) { showMsg('Columns "Group Name" and "Capability" are required.', 'error'); return; }

      const groupMap = new Map<string, CapGroup>();
      rows.slice(1).forEach((row) => {
        const groupName = String(row[grpIdx] || '').trim();
        const capName = String(row[capIdx] || '').trim();
        if (!groupName && !capName) return;

        const key = groupName || 'Ungrouped';
        if (!groupMap.has(key)) {
          const dept = deptIdx !== -1 ? String(row[deptIdx] || '').trim() : '';
          groupMap.set(key, { id: uid(), name: key, department: dept, source: 'user', capabilities: [] });
        }
        if (capName) groupMap.get(key)!.capabilities.push({ id: uid(), name: capName, description: descIdx !== -1 ? String(row[descIdx] || '').trim() : '' });
      });

      const newGroups = [...groupMap.values()];
      if (newGroups.length === 0) { showMsg('No valid rows found in file.', 'warning'); return; }

      setCapGroups((prev) => [...prev, ...newGroups]);
      const totalCaps = newGroups.reduce((acc, g) => acc + g.capabilities.length, 0);
      showMsg(`Imported ${newGroups.length} group${newGroups.length !== 1 ? 's' : ''} with ${totalCaps} capabilities.`);
    } catch {
      showMsg('Failed to read Excel file.', 'error');
    }
  };

  const handleSave = async () => {
    try {
      const normalizedGroups = capGroups.map((g) => ({ ...g, capabilities: g.capabilities.map((c) => ({ ...c, department: g.department || '' })) }));
      await api.request({ method: 'post', url: `${apiBase}/capabilities`, data: { features, capGroups: normalizedGroups } });
      showMsg('Capabilities saved successfully!');
      loadCapabilities();
    } catch {
      showMsg('Failed to save', 'error');
    }
  };

  const selectedCount = featureSpecs.filter((f) => isOn(f._id)).length;

  const filteredGroups = searchQuery.trim()
    ? capGroups.filter((g) => {
        const q = searchQuery.toLowerCase();
        return g.name?.toLowerCase().includes(q) || g.department?.toLowerCase().includes(q) || g.capabilities?.some((c) => c.name?.toLowerCase().includes(q));
      })
    : capGroups;

  const groupedGroupEntries = groupByDept(filteredGroups);
  const viewingGroup = capGroups.find((g) => g.id === viewingGroupId) || null;

  const groupListPanel = (
    <View style={panel}>
      <View style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: BP_BORDER }}>
        <TextField filled startIcon={ICONS.search} placeholder="Search groups…" value={searchQuery} onChangeText={setSearchQuery} autoCorrect={false} endPadding={searchQuery ? 28 : 0} />
        {!!searchQuery && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearchQuery('')} className="absolute items-center justify-center" style={{ right: 20, top: 20, width: 24, height: 24 }}><SymbolView name={ICONS.close} size={15} tintColor="#64748b" /></Pressable>}
      </View>
      {groupedGroupEntries.length === 0 ? (
        <Text style={{ color: '#94a3b8', fontSize: 13, textAlign: 'center', paddingVertical: 32 }}>No groups match your search.</Text>
      ) : (
        groupedGroupEntries.map(([dept, deptGroups]) => (
          <ListGroup key={dept} title={dept}>
            {deptGroups.map((group) => {
              const active = group.id === viewingGroupId;
              const n = group.capabilities?.length || 0;
              return (
                <Pressable key={group.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setViewingGroupId(group.id)} className="flex-row items-center hover:bg-[#f8fafc]"
                  style={{ gap: 10, paddingHorizontal: 16, paddingVertical: 9, borderLeftWidth: 3, borderLeftColor: active ? CAP_ACCENT : 'transparent', backgroundColor: active ? `${CAP_ACCENT}0F` : undefined }}>
                  <IconTile />
                  <View className="min-w-0 flex-1">
                    <View className="flex-row items-center" style={{ gap: 5 }}>
                      {isAdmin && <SourceBadge source={group.source} />}
                      <Text numberOfLines={1} className="shrink" style={{ fontSize: 13.5, fontWeight: '700', color: '#16223f' }}>{group.name || 'Untitled group'}</Text>
                    </View>
                    <Text style={{ fontSize: 11.5, color: '#94a3b8' }}>{`${n} capabilit${group.capabilities?.length === 1 ? 'y' : 'ies'}`}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ListGroup>
        ))
      )}
    </View>
  );

  const emptyDetailState = <Card className="items-center p-12"><Text style={{ color: '#94a3b8', fontSize: 14 }}>Select a group to view its capabilities.</Text></Card>;

  const groupDetailPanel = viewingGroup && (
    <View>
      {isMobile && (
        <Pressable accessibilityRole="button" onPress={() => setViewingGroupId(null)} className="flex-row items-center self-start" style={{ gap: 4, marginBottom: 12 }}>
          <SymbolView name={ICONS.back} size={15} tintColor="#64748b" />
          <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#64748b' }}>Back to groups</Text>
        </Pressable>
      )}
      <GroupCard key={viewingGroup.id} group={viewingGroup} onChange={(patch) => updateGroup(viewingGroup.id, patch)} onRemove={() => removeGroup(viewingGroup.id)}
        departments={mergedDepartments} readOnly={isAdmin} askConfirm={askConfirm} />
    </View>
  );

  return (
    <View className="flex-1" style={{ backgroundColor: PAGE_BG }}>
      {noticeBanner}
      <View style={{ padding: isMobile ? 12 : 24, gap: 20 }}>
        {featureSpecs.length > 0 && (
          <View style={panel}>
            <View className="flex-row items-center" style={headerBar}>
              <SymbolView name={ICONS.layers} size={18} tintColor={CAP_ACCENT} />
              <Text className="flex-1 font-bold text-[#16223f]" style={{ fontSize: 14 }}>Available Features</Text>
              <Chip label={`${selectedCount}/${featureSpecs.length}`} color={CAP_ACCENT} backgroundColor={`${CAP_ACCENT}18`} bold height={24} fontSize={11} />
            </View>
            <View style={{ padding: 12, gap: 6 }}>
              {featureSpecs.map((f) => {
                const on = isOn(f._id);
                return (
                  <Pressable key={f._id} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: isAdmin }} onPress={() => !isAdmin && toggle(f._id)} className="flex-row items-center"
                    style={{ gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: on ? '#86efac' : BP_BORDER, backgroundColor: on ? '#f0fdf4' : '#fff' }}>
                    <SymbolView name={on ? ICONS.checked : ICONS.unchecked} size={20} tintColor={isAdmin ? '#cbd5e1' : on ? CAP_ACCENT : '#94a3b8'} />
                    <Text style={{ fontSize: 14, color: '#0f172a' }}>{f.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <View className="flex-row flex-wrap items-center justify-between" style={{ gap: 16 }}>
          <View className="flex-row items-center" style={{ gap: 10 }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: '#16223f' }}>Capabilities</Text>
            <Chip label={`${capGroups.length} groups`} color={CAP_ACCENT} backgroundColor={`${CAP_ACCENT}18`} bold height={24} fontSize={11} />
          </View>
          {!isAdmin && (
            <View className="flex-row flex-wrap items-center" style={{ gap: 8 }}>
              <AppButton label="Download Template" variant="outlined" size="small" startIcon={ICONS.download} onPress={handleDownloadTemplate} />
              <AppButton label="Upload" variant="outlined" size="small" startIcon={ICONS.upload} onPress={handleUpload} />
              <AppButton label="New Group" color={CAP_ACCENT} startIcon={ICONS.add} onPress={addGroup} />
            </View>
          )}
        </View>

        {capGroups.length === 0 ? (
          <Card className="items-center p-12"><Text className="text-center" style={{ color: '#94a3b8', fontSize: 14 }}>{isAdmin ? 'No capability groups.' : <>No capability groups found. Click <Text style={{ fontWeight: '700' }}>New Group</Text> to add one.</>}</Text></Card>
        ) : isMobile ? (
          viewingGroup ? groupDetailPanel : groupListPanel
        ) : (
          <View className="flex-row items-start" style={{ gap: 20 }}>
            <View style={{ width: 300 }}>{groupListPanel}</View>
            <View className="min-w-0 flex-1">{viewingGroup ? groupDetailPanel : emptyDetailState}</View>
          </View>
        )}

        {!isAdmin && (
          <Card className="flex-row flex-wrap items-center justify-between" style={{ gap: 16, paddingVertical: 16 }}>
            <Text style={{ fontSize: 12.5, color: '#94a3b8', flex: 1, minWidth: 220 }}>Save applies your feature toggles and any changes made to capability groups.</Text>
            <SaveButton label="Save Capabilities" onClick={handleSave} />
          </Card>
        )}
      </View>
      {confirmDialog}
    </View>
  );
}
