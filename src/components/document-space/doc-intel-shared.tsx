import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Text, View } from 'react-native';

import AiAssistTextField from '@/components/ui/ai-assist-text-field';
import { AppButton } from '@/components/ui/form-controls';
import { docIntelAdminApi, type Raw, type ReviewRow } from '@/lib/doc-intel/api';

import {
  BUTTON_COLORS,
  DialogActions,
  DialogContent,
  DialogFrame,
  DialogTitle,
  ICONS,
  Icon,
  type ButtonColor,
} from './doc-intel-ui';

export const C = {
  navy: '#0a1628',
  ink: '#16223f',
  primary: '#185FA5',
  accent: '#378ADD',
  indigo: '#4f46e5',
  border: '#e2e8f0',
  muted: '#64748b',
  faint: '#94a3b8',
  surface: '#f8fafc',
  blueBg: '#E6F1FB',
  red: '#dc2626',
  redBg: '#fef2f2',
  amber: '#b45309',
  amberBg: '#fffbeb',
  green: '#15803d',
  greenBg: '#f0fdf4',
  slate: '#475569',
  slateBg: '#f1f5f9',
  blue: '#1d4ed8',
  blueBgSoft: '#eff6ff',
};

export const formatDate = (d: string | Date | null | undefined) => {
  if (!d) return '';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDateTime = (d: string | Date | null | undefined) => {
  if (!d) return '';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '';
  return `${formatDate(date)}, ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

export type Tone = { label: string; color: string; bg: string };
export type ToneTable = Record<string, Tone>;

const tone = (label: string, color: string, bg: string): Tone => ({ label, color, bg });

export const GENERIC_SOURCE_LABELS: Record<string, string> = {
  planet_default: 'BotsPlanet default',
  admin: 'Your company',
};

export const genericVersionLabel = (row: { source?: string; versionNo?: number | null }) =>
  row.source === 'planet_default' ? 'Default' : `v${row.versionNo}`;

export const GENERIC_STATUS: ToneTable = {
  active: tone('Active', C.green, C.greenBg),
  superseded: tone('Previous version', C.slate, C.slateBg),
  removed: tone('Removed', C.red, C.redBg),
};

export const SCOPE_LABELS: Record<string, string> = {
  department: 'Department',
  org: 'Organization-wide',
};

export const WORKING_STATE: ToneTable = {
  draft: tone('Draft', C.slate, C.slateBg),
  pending_admin_approval: tone('Waiting for admin', C.amber, C.amberBg),
  returned: tone('Returned by admin', C.red, C.redBg),
};

export const workingState = (working: Raw | null | undefined) => {
  if (!working) return null;
  if (working.status === 'pending_admin_approval') return 'pending_admin_approval';
  if (working.lastAdminDecision?.outcome === 'rejected') return 'returned';
  return 'draft';
};

export const INVITATION_STATUS: ToneTable = {
  pending: tone('Sent', C.blue, C.blueBgSoft),
  in_progress: tone('In progress', C.blue, C.blueBgSoft),
  submitted: tone('Submitted', C.amber, C.amberBg),
  returned: tone('Returned', C.red, C.redBg),
  accepted: tone('Accepted', C.green, C.greenBg),
  declined: tone('Declined', C.red, C.redBg),
  withdrawn: tone('Withdrawn', C.slate, C.slateBg),
};

export const SECTION_TYPES: Record<string, { label: string; hint: string }> = {
  locked: { label: 'Locked text', hint: "Fixed wording your department owns. Documents can't change it." },
  free: { label: 'Free section', hint: 'The agent writes it from your guidance.' },
  typed: { label: 'Typed section', hint: 'Fields the agent fills, shown as a table or as sub-sections.' },
};

export const BLANK_KINDS: Record<string, string> = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  dropdown: 'Dropdown',
};

export const DISPLAY_LABELS: Record<string, string> = {
  table: 'Table',
  subsections: 'Sub-sections',
};

export const statusTone = (table: ToneTable, status: string | null | undefined) =>
  table[status ?? ''] || tone(String(status || '—'), C.slate, C.slateBg);

export type Failure = { code?: string; message: string; target?: string; [key: string]: unknown };

export type CheckResult = { ok: boolean; failures?: Failure[]; warnings?: Failure[]; structure?: Raw | null };

export const messageOf = (e: unknown) => (e as { message?: string } | null)?.message ?? '';

export const failedCheck = (e: unknown): CheckResult => {
  const err = e as { failures?: Failure[]; code?: string; message?: string };
  return {
    ok: false,
    failures: err.failures?.length ? err.failures : [{ code: err.code, message: err.message ?? '' }],
    warnings: [],
  };
};

export type DocIntelChange = { kind?: string; entityType?: string; entityId?: string; agentId?: string; local?: boolean };

const listeners = new Set<(d: DocIntelChange) => void>();

export function emitDocIntelChanged(detail: DocIntelChange = {}) {
  listeners.forEach((fn) => fn(detail));
}

export function useDocIntelChanged(handler: (d: DocIntelChange) => void) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const fn = (d: DocIntelChange) => ref.current(d);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
}

export const useRemoteDocIntelChange = (handler: (d: DocIntelChange) => void) =>
  useDocIntelChanged((d) => {
    if (!d.local) handler(d);
  });

export const REVIEWS_CHANGED = 'doc-intel:reviews-changed';

export const announceReviewsChanged = (templateId: string) =>
  emitDocIntelChanged({ kind: REVIEWS_CHANGED, entityType: 'template', entityId: templateId, local: true });

export function usePendingReviews(enabled = true, scope: string | null = null) {
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const seq = useRef(0);
  const refresh = useRef(() => {});
  useEffect(() => {
    refresh.current = () => {
      if (!enabled) {
        setRows([]);
        return;
      }
      const n = ++seq.current;
      docIntelAdminApi.reviews
        .list()
        .then((r) => {
          if (n === seq.current) setRows(Array.isArray(r) ? r : []);
        })
        .catch(() => {});
    };
  });

  useEffect(() => {
    refresh.current();
  }, [enabled, scope]);
  useDocIntelChanged(() => refresh.current());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh.current();
    });
    return () => sub.remove();
  }, []);
  return rows;
}

export function StatusChip({ table, status, label }: { table: ToneTable; status: string | null | undefined; label?: string }) {
  const t = statusTone(table, status);
  return (
    <View className="self-start rounded-full px-2.5 py-0.5" style={{ backgroundColor: t.bg }}>
      <Text numberOfLines={1} className="text-[11px] font-bold" style={{ color: t.color, lineHeight: 15 }}>
        {label || t.label}
      </Text>
    </View>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  confirmColor = 'primary',
  busy = false,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  confirmColor?: ButtonColor;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <DialogFrame open={!!open} onClose={busy ? undefined : onClose}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {message ? <Text className="text-[13.5px] leading-5 text-[#64748b]">{message}</Text> : null}
        {children}
      </DialogContent>
      <DialogActions>
        <AppButton label="Cancel" variant="text" disabled={busy} onPress={onClose} />
        <AppButton label={confirmLabel} color={BUTTON_COLORS[confirmColor]} loading={busy} loadingLabel={confirmLabel} onPress={onConfirm} />
      </DialogActions>
    </DialogFrame>
  );
}

export function CommentDialog({
  open,
  title,
  message,
  label = 'Comment',
  required = false,
  confirmLabel = 'Send',
  confirmColor = 'primary',
  busy = false,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  message?: string;
  label?: string;
  required?: boolean;
  confirmLabel?: string;
  confirmColor?: ButtonColor;
  busy?: boolean;
  onConfirm: (comment: string) => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [text, setText] = useState('');
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setText('');
  }
  const blocked = busy || (required && !text.trim());
  return (
    <DialogFrame open={!!open} onClose={busy ? undefined : onClose} maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {message ? <Text className="mb-3 text-[13.5px] leading-5 text-[#64748b]">{message}</Text> : null}
        <Text className="mb-1.5 text-[12px] font-semibold text-[#64748b]">
          {label}
          {required ? ' *' : ''}
        </Text>
        <AiAssistTextField
          fieldType="comment"
          fieldLabel={label}
          context={{ About: title }}
          subjectKey="About"
          autoFocus
          multiline
          rows={3}
          placeholder={label}
          value={text}
          onChangeText={setText}
        />
        {children}
      </DialogContent>
      <DialogActions>
        <AppButton label="Cancel" variant="text" disabled={busy} onPress={onClose} />
        <AppButton
          label={confirmLabel}
          color={BUTTON_COLORS[confirmColor]}
          disabled={blocked}
          loading={busy}
          loadingLabel={confirmLabel}
          onPress={() => onConfirm(text.trim())}
        />
      </DialogActions>
    </DialogFrame>
  );
}

const TONE = {
  error: { name: ICONS.error, color: C.red, bg: C.redBg },
  warning: { name: ICONS.warning, color: C.amber, bg: C.amberBg },
};

function FailureRow({ failure, severity }: { failure: Failure; severity: keyof typeof TONE }) {
  const { name, color, bg } = TONE[severity];
  return (
    <View className="flex-row items-start gap-2 rounded-lg border px-3 py-2" style={{ backgroundColor: bg, borderColor: `${color}26` }}>
      <View className="mt-px">
        <Icon name={name} size={17} color={color} />
      </View>
      <Text className="min-w-0 flex-1 text-[12.5px] leading-[18px]" style={{ color: C.ink }}>
        {failure.message}
      </Text>
    </View>
  );
}

export function FailureList({ errors = [], warnings = [] }: { errors?: Failure[]; warnings?: Failure[] }) {
  if (!errors.length && !warnings.length) return null;
  return (
    <View accessibilityLabel="Problems found" className="gap-1.5">
      {errors.map((f, i) => (
        <FailureRow key={`e${i}`} failure={f} severity="error" />
      ))}
      {warnings.map((f, i) => (
        <FailureRow key={`w${i}`} failure={f} severity="warning" />
      ))}
    </View>
  );
}

const CHANGE: ToneTable = {
  added: tone('Added', C.green, C.greenBg),
  removed: tone('Removed', C.red, C.redBg),
  moved: tone('Moved', C.blue, C.blueBgSoft),
  changed: tone('Changed', C.amber, C.amberBg),
  unchanged: tone('Unchanged', C.slate, C.slateBg),
};
const SPOT_CHANGE: ToneTable = {
  newly_accepted: tone('Newly accepted', C.green, C.greenBg),
  added: tone('Added', C.green, C.greenBg),
  removed: tone('Removed', C.red, C.redBg),
  sections_changed: tone('Sections changed', C.amber, C.amberBg),
};

const show = (v: unknown) =>
  v === null || v === undefined || v === '' ? '—' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v);

export function TextOps({ ops = [] }: { ops?: Raw[] }) {
  return (
    <Text className="text-[13px] leading-5" style={{ color: C.ink }}>
      {ops.map((o, i) =>
        o.op === 'insert' ? (
          <Text key={i} style={{ color: C.green, textDecorationLine: 'underline', backgroundColor: C.greenBg }}>
            {o.text}
          </Text>
        ) : o.op === 'delete' ? (
          <Text key={i} style={{ color: C.red, textDecorationLine: 'line-through', backgroundColor: C.redBg }}>
            {o.text}
          </Text>
        ) : (
          <Text key={i}>{o.text}</Text>
        ),
      )}
    </Text>
  );
}

const FIELD_NAMES: Record<string, string> = {
  showTitle: 'Title in print',
  numbered: 'Title numbered',
  titleAlign: 'Title position',
  newPage: 'Starts on a new page',
  layout: 'Layout',
  align: 'Side',
  labelPosition: 'Label position',
  companyLine: 'Company line',
  places: 'Signing places',
};

function FieldChanges({ fields }: { fields?: Raw[] }) {
  if (!fields?.length) return null;
  return (
    <View className="mt-1.5 gap-0.5">
      {fields.map((f, i) => (
        <Fragment key={i}>
          <View className="sm:flex-row sm:gap-3">
            <Text className="text-[12px] sm:w-40" style={{ color: C.muted }}>
              {FIELD_NAMES[f.field] || f.field}
            </Text>
            <Text className="min-w-0 flex-1 text-[12.5px]" style={{ color: C.ink }}>
              {show(f.before)} → {show(f.after)}
            </Text>
          </View>
        </Fragment>
      ))}
    </View>
  );
}

export function VersionDiffView({ diff }: { diff: Raw | null | undefined }) {
  if (!diff) return null;
  return (
    <View className="gap-3">
      <Text className="text-[12.5px]" style={{ color: C.muted }}>
        {diff.baseVersionNo ? `v${diff.baseVersionNo} → v${diff.targetVersionNo}` : `First version (v${diff.targetVersionNo})`}
      </Text>
      {diff.settings?.length > 0 && (
        <View>
          <Text className="text-[10.5px] font-bold uppercase tracking-[0.6px]" style={{ color: C.faint }}>
            Settings
          </Text>
          {(diff.settings as Raw[]).map((s, i) => (
            <Text key={i} className="text-[12.5px]" style={{ color: C.ink }}>
              {s.field}: {show(s.before)} → {show(s.after)}
            </Text>
          ))}
        </View>
      )}
      {((diff.items as Raw[]) || []).map((it, i) => {
        const badge = it.kind === 'spot' && it.spotChange ? SPOT_CHANGE[it.spotChange] : CHANGE[it.change];
        return (
          <View
            key={i}
            className="rounded-lg border p-2.5"
            style={{ borderColor: C.border, opacity: it.change === 'unchanged' ? 0.7 : 1 }}>
            <View className="flex-row flex-wrap items-center gap-2">
              <Text
                className="text-[13px] font-bold"
                style={{ color: C.navy, textDecorationLine: it.change === 'removed' ? 'line-through' : 'none' }}>
                {it.kind === 'spot' ? `Reserved for ${it.departmentName || 'another department'}` : it.title}
              </Text>
              {badge && <StatusChip table={{ x: badge }} status="x" />}
            </View>
            <FieldChanges fields={it.fields} />
            {((it.text as Raw[]) || []).map((t, n) => (
              <View key={n} className="mt-1.5">
                <Text className="text-[11.5px]" style={{ color: C.muted }}>
                  {t.field}
                </Text>
                <TextOps ops={t.ops} />
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}
