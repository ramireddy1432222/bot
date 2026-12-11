import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/form-controls';
import { docIntelAdminApi, type Raw, type ReviewRow } from '@/lib/doc-intel/api';

import {
  C,
  CommentDialog,
  FailureList,
  SCOPE_LABELS,
  VersionDiffView,
  announceReviewsChanged,
  formatDate,
  formatDateTime,
  messageOf,
  useRemoteDocIntelChange,
  type Failure,
} from './doc-intel-shared';
import { ItemsList, draftFromVersion, splitValidation } from './doc-intel-templates';
import { Alert, ICONS, Icon, Skeleton, Snackbar } from './doc-intel-ui';

type ActionError = { message: string; failures?: Failure[] };

const asActionError = (e: unknown): ActionError => ({
  message: messageOf(e),
  failures: (e as { failures?: Failure[] } | null)?.failures,
});

const COLUMNS = ['md:flex-[1.6]', 'md:flex-[1.1]', 'md:w-[80px]', 'md:flex-1', 'md:w-[150px]'];

export function ReviewsPanel({
  onCount,
  openId: openIdProp,
  onOpenChange,
}: {
  onCount?: (n: number) => void;
  openId?: string | null;
  onOpenChange?: (id: string | null) => void;
}) {
  const [rows, setRows] = useState<ReviewRow[] | null>(null);
  const [error, setError] = useState('');
  const [ownOpenId, setOwnOpenId] = useState<string | null>(null);
  const [snack, setSnack] = useState('');
  const openId = onOpenChange ? openIdProp || null : ownOpenId;
  const setOpenId = onOpenChange || setOwnOpenId;
  const closeSnack = useCallback(() => setSnack(''), []);

  const load = useCallback(async () => {
    setError('');
    try {
      const r = await docIntelAdminApi.reviews.list();
      setRows(r || []);
      onCount?.((r || []).length);
    } catch (e) {
      setError(messageOf(e));
    }
  }, [onCount]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);
  useRemoteDocIntelChange(() => load());

  const snackbar = <Snackbar open={!!snack} message={snack} onClose={closeSnack} />;

  if (openId) {
    const onDecided = (message: string) => {
      announceReviewsChanged(openId);
      setOpenId(null);
      setSnack(message);
      setRows(null);
      load();
    };
    if (rows === null && !error) {
      return (
        <View>
          <Skeleton height={60} />
          <Skeleton height={200} />
        </View>
      );
    }
    const row = (rows || []).find((r) => r.templateId === openId);
    if (row?.kind === 'delete') {
      return <DeleteReviewDetail templateId={openId} onBack={() => setOpenId(null)} onDecided={onDecided} />;
    }
    return <ReviewDetail templateId={openId} onBack={() => setOpenId(null)} onDecided={onDecided} />;
  }

  return (
    <View className="gap-3">
      {snackbar}
      {error ? (
        <Alert severity="error" action={<AppButton label="Retry" variant="text" size="small" onPress={load} />}>
          {error}
        </Alert>
      ) : (
        <View className="overflow-hidden rounded-[14px] border bg-white" style={{ borderColor: C.border }}>
          <View className="hidden border-b px-5 py-3 md:flex md:flex-row" style={{ backgroundColor: C.surface, borderColor: C.border }}>
            {['Template', 'Department', 'Request', 'Submitted by', 'Submitted'].map((h, i) => (
              <Text key={h} className={`text-[10px] font-bold uppercase tracking-[0.6px] ${COLUMNS[i]}`} style={{ color: C.muted }}>
                {h}
              </Text>
            ))}
          </View>
          {rows === null ? (
            <View className="px-5 py-3">
              <Skeleton height={28} />
              <Skeleton height={28} />
            </View>
          ) : rows.length === 0 ? (
            <View className="items-center py-14">
              <View className="mb-2">
                <Icon name={ICONS.factCheck} size={40} color={C.border} />
              </View>
              <Text className="text-[13px]" style={{ color: C.muted }}>
                Nothing waiting for your approval.
              </Text>
            </View>
          ) : (
            rows.map((r, i) => (
              <Pressable key={r.templateId} accessibilityRole="button" onPress={() => setOpenId(r.templateId)}>
                {({ pressed }) => (
                  <View
                    className="gap-0.5 px-5 py-3 md:flex-row md:items-center md:gap-0"
                    style={{
                      borderBottomWidth: i < rows.length - 1 ? 1 : 0,
                      borderColor: C.border,
                      backgroundColor: pressed ? C.surface : '#fff',
                    }}>
                    <Text numberOfLines={1} className={`text-[13px] font-semibold ${COLUMNS[0]}`} style={{ color: C.navy }}>
                      {r.templateName}
                    </Text>
                    <Text numberOfLines={1} className={`text-[12.5px] ${COLUMNS[1]}`} style={{ color: C.muted }}>
                      {r.departmentName}
                    </Text>
                    {r.kind === 'delete' ? (
                      <Text className={`text-[12.5px] font-semibold ${COLUMNS[2]}`} style={{ color: C.red }}>
                        Delete
                      </Text>
                    ) : (
                      <Text className={`text-[12.5px] ${COLUMNS[2]}`} style={{ color: C.ink }}>
                        v{r.versionNo}
                      </Text>
                    )}
                    <Text numberOfLines={1} className={`text-[12.5px] ${COLUMNS[3]}`} style={{ color: C.muted }}>
                      {r.submittedByName}
                    </Text>
                    <Text className={`text-[12px] ${COLUMNS[4]}`} style={{ color: C.muted }}>
                      {formatDateTime(r.submittedAt)}
                    </Text>
                  </View>
                )}
              </Pressable>
            ))
          )}
        </View>
      )}
    </View>
  );
}

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <View className="rounded-[14px] border bg-white p-4 sm:p-5" style={{ borderColor: C.border }}>
    <Text className="mb-3 text-[11px] font-bold uppercase tracking-[0.66px]" style={{ color: C.faint }}>
      {title}
    </Text>
    {children}
  </View>
);

const BackButton = ({ onBack }: { onBack: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onBack} className="self-start">
    <View className="flex-row items-center gap-1.5 py-1">
      <Icon name={ICONS.back} size={18} color={C.muted} />
      <Text className="text-[13px] font-semibold" style={{ color: C.muted }}>
        All reviews
      </Text>
    </View>
  </Pressable>
);

function useDecide(onDecided: (message: string) => void, setRejecting: (v: boolean) => void, afterError?: () => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const decide =
    <A extends unknown[]>(name: string, fn: (...args: A) => Promise<unknown>, message: string) =>
    async (...args: A) => {
      if (busy) return;
      setBusy(name);
      setActionError(null);
      try {
        await fn(...args);
        setRejecting(false);
        onDecided(message);
      } catch (e) {
        setActionError(asActionError(e));
        afterError?.();
      } finally {
        setBusy(null);
      }
    };
  return { busy, actionError, decide };
}

type DetailProps = { templateId: string; onBack: () => void; onDecided: (message: string) => void };

export function ReviewDetail({ templateId, onBack, onDecided }: DetailProps) {
  const [review, setReview] = useState<Raw | null>(null);
  const [error, setError] = useState<ActionError | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const { busy, actionError, decide } = useDecide(onDecided, setRejecting);

  const load = useCallback(async () => {
    setError(null);
    try {
      setReview(await docIntelAdminApi.reviews.get(templateId));
    } catch (e) {
      setError(asActionError(e));
    }
  }, [templateId]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const back = <BackButton onBack={onBack} />;
  if (error) {
    return (
      <View className="gap-2">
        {back}
        <Alert severity="error" action={<AppButton label="Retry" variant="text" size="small" onPress={load} />}>
          {error.message}
        </Alert>
      </View>
    );
  }
  if (!review) {
    return (
      <View>
        {back}
        <Skeleton height={60} />
        <Skeleton height={200} />
      </View>
    );
  }

  const { template, version, diff } = review;
  const validation = splitValidation(review.validation);
  const blocked = validation.errors.length > 0;
  const versionNo: number = version?.versionNo;
  const draft = draftFromVersion(version);

  return (
    <View className="gap-4">
      {back}
      <View>
        <Text className="text-[20px] font-extrabold" style={{ color: C.navy }}>
          {template?.name}
        </Text>
        <Text className="text-[12.5px]" style={{ color: C.muted }}>
          {template?.domainDepartmentName} · v{versionNo}
          {diff && !diff.baseVersionNo ? ' · first version' : ''} · {SCOPE_LABELS[draft.settings.scope] || draft.settings.scope}
        </Text>
      </View>
      {(validation.errors.length > 0 || validation.warnings.length > 0) && (
        <FailureList errors={validation.errors} warnings={validation.warnings} />
      )}
      {actionError && (
        <>
          <Alert severity="error">{actionError.message}</Alert>
          <FailureList errors={actionError.failures || []} />
        </>
      )}
      <View className="flex-row flex-wrap items-center gap-2">
        <AppButton
          label="Approve"
          color="#2e7d32"
          disabled={blocked || (!!busy && busy !== 'approve')}
          loading={busy === 'approve'}
          loadingLabel="Approve"
          onPress={decide('approve', () => docIntelAdminApi.reviews.approve(templateId, versionNo), `Approved v${versionNo}`)}
        />
        <AppButton label="Reject" variant="outlined" color="#d32f2f" disabled={!!busy} onPress={() => setRejecting(true)} />
        {blocked && (
          <Text className="text-[12.5px]" style={{ color: C.red }}>
            Fix-ups needed: reject with a comment.
          </Text>
        )}
      </View>
      <Card title="What changed">
        <VersionDiffView diff={diff} />
      </Card>
      <Card title="Full version">
        <ItemsList items={draft.items} readOnly onSelect={() => {}} />
      </Card>
      <CommentDialog
        open={rejecting}
        title="Send this version back?"
        message="The department's head sees your comment."
        label="What needs to change?"
        required
        confirmLabel="Reject"
        confirmColor="error"
        busy={busy === 'reject'}
        onClose={() => setRejecting(false)}
        onConfirm={decide('reject', (c: string) => docIntelAdminApi.reviews.reject(templateId, versionNo, c), `Sent v${versionNo} back`)}
      />
    </View>
  );
}

const UsageLine = ({ doc, last }: { doc: Raw; last: boolean }) => (
  <View className="py-2" style={{ borderBottomWidth: last ? 0 : 1, borderColor: C.border }}>
    <Text numberOfLines={1} className="text-[13px] font-semibold" style={{ color: doc.ownerLeft ? C.faint : C.ink }}>
      {doc.ownerName || 'Someone'}
      {doc.ownerLeft ? ' (has left)' : ''}
    </Text>
    <Text numberOfLines={1} className="text-[12px]" style={{ color: C.muted }}>
      {doc.title || doc.documentNumber} · last edit {formatDateTime(doc.updatedAt)}
    </Text>
  </View>
);

export function DeleteReviewDetail({ templateId, onBack, onDecided }: DetailProps) {
  const [review, setReview] = useState<Raw | null>(null);
  const [error, setError] = useState<ActionError | null>(null);
  const [rejecting, setRejecting] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setReview(await docIntelAdminApi.reviews.deleteRequest(templateId));
    } catch (e) {
      setError(asActionError(e));
    }
  }, [templateId]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const { busy, actionError, decide } = useDecide(onDecided, setRejecting, () => load());

  const back = <BackButton onBack={onBack} />;
  if (error) {
    return (
      <View className="gap-2">
        {back}
        <Alert severity="error" action={<AppButton label="Retry" variant="text" size="small" onPress={load} />}>
          {error.message}
        </Alert>
      </View>
    );
  }
  if (!review) {
    return (
      <View>
        {back}
        <Skeleton height={60} />
        <Skeleton height={200} />
      </View>
    );
  }

  const { template, usage } = review;
  const request = template?.deleteRequest;
  const stop = usage.newDocumentsStop;
  const leftCount: number = usage.left.length;
  const writing: Raw[] = usage.writing;
  const waiting: Raw[] = usage.waiting;
  return (
    <View className="gap-4">
      {back}
      <View>
        <Text className="text-[20px] font-extrabold" style={{ color: C.navy }}>
          Delete “{template?.name}”?
        </Text>
        <Text className="text-[12.5px]" style={{ color: C.muted }}>
          {template?.domainDepartmentName} · {SCOPE_LABELS[template?.scope] || template?.scope}
          {request ? ` · asked by ${request.requestedByName || 'the head of department'}, ${formatDateTime(request.requestedAt)}` : ''}
        </Text>
      </View>
      <Text className="text-[13px] leading-5" style={{ color: C.ink }}>
        You let the whole organization use this template, so its head of department needs your yes to delete it. Documents already
        started can still be finished after the delete.
      </Text>
      {usage.blockedReason ? <Alert severity="warning">{usage.blockedReason}</Alert> : null}
      {actionError && <Alert severity="error">{actionError.message}</Alert>}
      <View className="flex-row flex-wrap items-center gap-2">
        <AppButton
          label="Yes, delete"
          color="#d32f2f"
          disabled={!usage.canDelete || (!!busy && busy !== 'approve')}
          loading={busy === 'approve'}
          loadingLabel="Yes, delete"
          onPress={decide('approve', () => docIntelAdminApi.reviews.approveDelete(templateId), `Deleted “${template?.name}”`)}
        />
        <AppButton label="No, keep it" variant="outlined" disabled={!!busy} onPress={() => setRejecting(true)} />
      </View>
      <Card title="Who still uses it">
        {!writing.length && !waiting.length && !leftCount && (
          <Text className="text-[13px]" style={{ color: C.muted }}>
            No one is using this template right now.
          </Text>
        )}
        {writing.length > 0 && (
          <View className="mb-2">
            <Text className="text-[12px] font-bold" style={{ color: C.ink }}>
              Still writing ({writing.length})
            </Text>
            {writing.map((d, i) => (
              <UsageLine key={d.documentId} doc={d} last={i === writing.length - 1} />
            ))}
          </View>
        )}
        {waiting.length > 0 && (
          <View className="mb-2">
            <Text className="text-[12px] font-bold" style={{ color: C.ink }}>
              Waiting for approval ({waiting.length}) · they will still finish normally
            </Text>
            {waiting.map((d, i) => (
              <UsageLine key={d.documentId} doc={d} last={i === waiting.length - 1} />
            ))}
          </View>
        )}
        {leftCount > 0 && (
          <Text className="text-[12.5px]" style={{ color: C.muted }}>
            {leftCount === 1 ? '1 draft belongs' : `${leftCount} drafts belong`} to people who left the company, so{' '}
            {leftCount === 1 ? "it doesn't" : "they don't"} count.
          </Text>
        )}
        {stop && (
          <Text className="mt-2 text-[12.5px]" style={{ color: C.amber }}>
            New documents are stopped. Last date: {formatDate(new Date(`${stop.lastDate}T12:00:00`))}
            {usage.lastDatePassed ? ' (passed)' : ''}.
          </Text>
        )}
      </Card>
      <CommentDialog
        open={rejecting}
        title="Keep this template?"
        message="The department's head sees your comment."
        label="Why should it stay?"
        required
        confirmLabel="Keep it"
        busy={busy === 'reject'}
        onClose={() => setRejecting(false)}
        onConfirm={decide('reject', (c: string) => docIntelAdminApi.reviews.rejectDelete(templateId, c), `Kept “${template?.name}”`)}
      />
    </View>
  );
}
