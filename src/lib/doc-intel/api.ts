/**
 * Document Intelligence clients: the seat's (`createDocIntelApi`) and the
 * admin's (`docIntelAdminApi`), errors, downloads and the feature flag.
 *
 * TypeScript port of the web app's docIntelApi.js. Every call goes through
 * Express (/api/doc-intel/* for the acting seat, /api/admin/doc-intel/* for
 * the tenant admin), which forwards to the agent API. The agent API owns every
 * rule, so its error `message` and `failures` are shown to people verbatim.
 *
 * Changes from the web version, for React Native:
 *   - Calls go through lib/api.ts (fetch) instead of axios.
 *   - Uploads take a `PickedFile` from lib/file-transfer's `pickFile`.
 *   - `generics.download` takes a file name and opens or saves the file itself
 *     (lib/api-download). `generics.preview` returns a `DownloadedFile` (a
 *     cached file or link) instead of a Blob. Phones can't hold a Blob.
 *   - Errors are thrown as `DocIntelError` (an Error) rather than a plain object;
 *     it has the same fields: status, code, message, failures, details.
 */
import { api, type HttpMethod, type QueryParams } from '@/lib/api';
import { fetchDownload, openOrSaveDownload, type DownloadedFile, type DownloadMode } from '@/lib/api-download';
import { appendFile, type PickedFile } from '@/lib/file-transfer';

import {
  shape,
  type Department,
  type DocumentRow,
  type DocumentView,
  type Inbox,
  type Raw,
  type Review,
  type ReviewRow,
  type TemplateDetail,
  type TemplateVersion,
  type VersionDiff,
} from './shapes';

export * from './shapes';

/* ─── errors ──────────────────────────────────────────────────── */

export type DocIntelFailure = { code?: string; message: string; [key: string]: unknown };

/** Any failed Document Intelligence call. `message` and `failures` can be shown as they are. */
export class DocIntelError extends Error {
  status: number;
  code: string;
  failures: DocIntelFailure[];
  details: Raw;

  constructor({ status, code, message, failures = [], details = {} }: {
    status: number;
    code: string;
    message: string;
    failures?: DocIntelFailure[];
    details?: Raw;
  }) {
    super(message);
    this.name = 'DocIntelError';
    this.status = status;
    this.code = code;
    this.failures = failures;
    this.details = details;
  }
}

/**
 * The agent API's error shapes → DocIntelError { status, code, message, failures, details }.
 *   - its own errors:     { detail: { code, message, failures, details } }
 *   - request validation: { detail: [{ loc, msg, type }] } (422)
 *   - session errors:     { detail: "Agent session expired or invalid. Reinitialize agent" } (403)
 *   - Express's proxy:    { detail: { code: "SEAT_NOT_YOURS" | "AGENT_API_UNAVAILABLE" | …, message } }
 */
export function normalizeDocIntelError(err: unknown): DocIntelError {
  if (err instanceof DocIntelError) return err;
  const response = (err as { response?: { status?: number; data?: Raw | null } } | null)?.response;
  const status = response?.status || 0;
  const data = response?.data && typeof response.data === 'object' ? response.data : null;
  const d = data?.detail;
  if (d && typeof d === 'object' && !Array.isArray(d)) {
    return new DocIntelError({
      status,
      code: d.code || 'ERROR',
      message: d.message || 'Something went wrong.',
      failures: d.failures || [],
      details: d.details || {},
    });
  }
  if (Array.isArray(d)) {
    return new DocIntelError({
      status,
      code: 'INVALID_REQUEST',
      message: 'Some fields are invalid.',
      failures: (d as Raw[]).map((e) => ({ code: e.type, message: `${((e.loc as unknown[]) || []).slice(1).join('.')}: ${e.msg}` })),
    });
  }
  if (typeof d === 'string') {
    return new DocIntelError({ status, code: /Reinitialize agent/i.test(d) ? 'SESSION_EXPIRED' : 'ERROR', message: d });
  }
  const plain = data?.message || data?.error;
  if (status && plain) return new DocIntelError({ status, code: 'ERROR', message: String(plain) });
  const message = err instanceof Error && err.message ? err.message : 'Network error';
  return new DocIntelError({ status, code: status ? 'ERROR' : 'NETWORK', message });
}

/* ─── helpers ─────────────────────────────────────────────────── */

const seg = (v: string | number) => encodeURIComponent(String(v));

/** Adapts each item of a list answer; anything else passes through. */
const mapList =
  <T>(fn: (r: Raw) => T) =>
  (r: unknown): T[] =>
    Array.isArray(r) ? r.map(fn) : (r as T[]);

type CallOptions = { params?: QueryParams; data?: unknown; retried?: boolean };

/** A file chosen for upload, as one multipart field named "file". */
const form = (file: PickedFile) => {
  const f = new FormData();
  appendFile(f, 'file', file);
  return f;
};

/* ─── the acting seat's client ────────────────────────────────── */

/**
 * Re-creates the seat's agent session (the web app's AuthContext.initAgentSession).
 * Returns the new session id, or nothing when it couldn't.
 */
export type ReinitAgentSession = (agentId: string, options: { force: boolean }) => Promise<string | null | undefined>;

/**
 * The acting seat's client. Express checks the seat (`x-agent-id`) is the
 * caller's and forwards with the agent session (`x-agent-session-id`).
 * On SESSION_EXPIRED, `reinit` is called once with `{ force: true }` and the
 * call is retried with the new session.
 */
export function createDocIntelApi({
  agentId,
  sessionId,
  reinit,
}: {
  agentId: string;
  sessionId: string;
  reinit?: ReinitAgentSession;
}) {
  let session = sessionId;

  // Answers are typed by each method below.
  const call = async (method: HttpMethod, path: string, { params, data, retried }: CallOptions = {}): Promise<any> => {
    try {
      const res = await api.request({
        method,
        url: `/doc-intel${path}`,
        params,
        data,
        headers: { 'x-agent-id': String(agentId), 'x-agent-session-id': String(session) },
      });
      return res.data;
    } catch (err) {
      const e = normalizeDocIntelError(err);
      if (e.code === 'SESSION_EXPIRED' && reinit && !retried) {
        const fresh = await reinit(agentId, { force: true });
        if (fresh) session = fresh;
        return call(method, path, { params, data, retried: true });
      }
      throw e;
    }
  };

  const detail = (p: Promise<Raw>) => p.then((t) => shape.templateDetail(t));
  const invitation = (p: Promise<Raw>) => p.then(shape.invitationView);
  const doc = (p: Promise<Raw>) => p.then(shape.documentView);

  // With no draft, the builder shows the live version, which the detail
  // view doesn't carry: fetch it alongside. The live version can be older
  // than the latest when the HoD made an earlier one live again.
  const getTemplate = async (id: string): Promise<TemplateDetail | null> => {
    const t: Raw | null = await call('get', `/templates/${seg(id)}`);
    const liveNo = t?.liveVersionNo ?? t?.latestPublishedVersionNo;
    if (t && t.revision !== undefined && !t.working && liveNo) {
      const live = await call('get', `/templates/${seg(id)}/versions/${seg(liveNo)}`).catch(() => null);
      return shape.templateDetail(t, live);
    }
    return shape.templateDetail(t);
  };

  return {
    me: (): Promise<Raw> => call('get', '/me'),
    departments: (): Promise<Department[]> => call('get', '/departments').then(mapList(shape.department)),
    /** Roles for a template's approval steps: [{roleId, roleName, departmentName, holders}]. */
    roles: (): Promise<Raw[]> => call('get', '/roles'),
    /** The caller's own signature (a transparent PNG as base64); only ever theirs. */
    signature: {
      get: (): Promise<Raw> => call('get', '/signature'),
      preview: (imageBase64: string): Promise<Raw> => call('post', '/signature/preview', { data: { imageBase64 } }),
      save: (imageBase64: string): Promise<Raw> => call('put', '/signature', { data: { imageBase64 } }),
      /** The person has no signature any more; documents already signed keep theirs. */
      remove: (): Promise<Raw> => call('delete', '/signature'),
    },
    inbox: (): Promise<Inbox | null> => call('get', '/inbox').then(shape.inbox),
    templates: {
      list: (view: string, search?: string): Promise<Raw[]> =>
        call('get', '/templates', { params: { view, ...(search ? { search } : {}) } }),
      create: (body: Raw) => detail(call('post', '/templates', { data: body })),
      get: getTemplate,
      versions: (id: string): Promise<Raw[]> => call('get', `/templates/${seg(id)}/versions`),
      version: (id: string, n: number): Promise<TemplateVersion | null> =>
        call('get', `/templates/${seg(id)}/versions/${seg(n)}`).then(shape.templateVersion),
      diff: (id: string, base: number, target: number): Promise<VersionDiff | null> =>
        call('get', `/templates/${seg(id)}/diff`, { params: { base, target } }).then(shape.versionDiff),
      ensureDraft: (id: string) => detail(call('post', `/templates/${seg(id)}/draft`)),
      saveDraft: (id: string, body: Raw) => detail(call('put', `/templates/${seg(id)}/draft`, { data: body })),
      validate: (id: string): Promise<Raw> => call('post', `/templates/${seg(id)}/draft/validate`),
      publish: (id: string, expectedRevision: number): Promise<Raw> =>
        call('post', `/templates/${seg(id)}/draft/publish`, { data: { expectedRevision } }).then((r: Raw) =>
          r?.template ? { ...r, template: shape.templateDetail(r.template) } : r,
        ),
      clone: (id: string, body: Raw) => detail(call('post', `/templates/${seg(id)}/clone`, { data: body })),
      /** New documents start from version n; documents already made keep theirs. */
      makeLive: (id: string, n: number, expectedRevision?: number | null) =>
        detail(
          call('post', `/templates/${seg(id)}/versions/${seg(n)}/make-live`, {
            data: expectedRevision != null ? { expectedRevision } : {},
          }),
        ),
      /**
       * Soft delete: gone from every list, no new documents; existing ones keep working.
       * Refused (TPL_IN_USE) while someone is still writing a document from it.
       */
      remove: (id: string): Promise<Raw> => call('post', `/templates/${seg(id)}/delete`),
      /** Who still uses it, and whether it can be deleted now (TemplateUsageView). The calls below answer with the same view, fresh. */
      usage: (id: string): Promise<Raw> => call('get', `/templates/${seg(id)}/usage`),
      stopNewDocuments: (id: string, lastDate: string, until: string): Promise<Raw> =>
        call('post', `/templates/${seg(id)}/stop-new-documents`, { data: { lastDate, until } }),
      allowNewDocuments: (id: string): Promise<Raw> => call('post', `/templates/${seg(id)}/allow-new-documents`),
      remindDraft: (id: string, documentId: string): Promise<Raw> =>
        call('post', `/templates/${seg(id)}/documents/${seg(documentId)}/remind`),
      /** Org-wide templates: the admin says yes before the delete. */
      requestDelete: (id: string): Promise<Raw> => call('post', `/templates/${seg(id)}/delete-request`),
      cancelDeleteRequest: (id: string): Promise<Raw> => call('post', `/templates/${seg(id)}/delete-request/cancel`),
      addSpot: (id: string, body: Raw) => detail(call('post', `/templates/${seg(id)}/draft/spots`, { data: body })),
      updateSpot: (id: string, spotId: string, body: Raw) =>
        detail(call('patch', `/templates/${seg(id)}/draft/spots/${seg(spotId)}`, { data: body })),
      removeSpot: (id: string, spotId: string) => detail(call('post', `/templates/${seg(id)}/spots/${seg(spotId)}/remove`)),
      resendSpot: (id: string, spotId: string, note?: string) =>
        invitation(call('post', `/templates/${seg(id)}/spots/${seg(spotId)}/resend`, { data: { note } })),
      reopenSpot: (id: string, spotId: string, note?: string) =>
        detail(call('post', `/templates/${seg(id)}/spots/${seg(spotId)}/reopen`, { data: { note } })),
    },
    invitations: {
      list: (as: string, status?: string): Promise<Raw[]> =>
        call('get', '/invitations', { params: { as, ...(status ? { status } : {}) } }),
      get: (id: string) => invitation(call('get', `/invitations/${seg(id)}`)),
      open: (id: string) => invitation(call('post', `/invitations/${seg(id)}/open`)),
      saveWorking: (id: string, body: Raw) => invitation(call('put', `/invitations/${seg(id)}/working-sections`, { data: body })),
      submit: (id: string, expectedRevision: number) =>
        invitation(call('post', `/invitations/${seg(id)}/submit`, { data: { expectedRevision, confirmApproved: true } })),
      decline: (id: string, reason: string) => invitation(call('post', `/invitations/${seg(id)}/decline`, { data: { reason } })),
      accept: (id: string) => invitation(call('post', `/invitations/${seg(id)}/accept`)),
      returnWithComment: (id: string, comment: string) =>
        invitation(call('post', `/invitations/${seg(id)}/return`, { data: { comment } })),
    },
    documents: {
      list: (view: string, status?: string): Promise<DocumentRow[]> =>
        call('get', '/documents', { params: { view, ...(status ? { status } : {}) } }).then(mapList(shape.documentRow)),
      get: (id: string) => doc(call('get', `/documents/${seg(id)}`)),
      print: (id: string): Promise<Raw> => call('get', `/documents/${seg(id)}/print`),
      checks: (id: string): Promise<Raw> => call('get', `/documents/${seg(id)}/checks`),
      /** Who a draft would go to if submitted now: {mode, steps: [{label, names, signs, problem}], ok, failures}. */
      route: (id: string): Promise<Raw> => call('get', `/documents/${seg(id)}/approval-route`),
      submit: (id: string, approverAgentIds: string[]) =>
        doc(call('post', `/documents/${seg(id)}/submit`, { data: { approverAgentIds } })),
      approve: (id: string, comment?: string) => doc(call('post', `/documents/${seg(id)}/approve`, { data: { comment: comment || null } })),
      reject: (id: string, comment: string) => doc(call('post', `/documents/${seg(id)}/reject`, { data: { comment } })),
      amend: (id: string) => doc(call('post', `/documents/${seg(id)}/amend`)),
      revoke: (id: string, reason: string) => doc(call('post', `/documents/${seg(id)}/revoke`, { data: { reason } })),
      retryPdf: (id: string): Promise<Raw> => call('post', `/documents/${seg(id)}/final-pdf/retry`),
      versions: (id: string): Promise<Raw[]> => call('get', `/documents/${seg(id)}/versions`),
      versionPdf: (id: string, v: number): Promise<Raw> => call('get', `/documents/${seg(id)}/versions/${seg(v)}/pdf`),
    },
  };
}

export type DocIntelApi = ReturnType<typeof createDocIntelApi>;

/* ─── the tenant admin's client ───────────────────────────────── */

/** An uploaded company template (generic) file. */
export type GenericFile = Raw;
/** A validation answer: whether the file can be used, and if not why (`failures`). */
export type ValidationResult = Raw;
/** A template as the admin's list shows it (TemplateSummaryView). */
export type AdminTemplate = Raw;
/** A template's live and draft sections ({ live, working }), read from the tenant database by Express. */
export type TemplateSections = Raw;

// Answers are typed by each method below.
const adminCall = async (method: HttpMethod, path: string, opts: { data?: unknown } = {}): Promise<any> => {
  try {
    return (await api.request({ method, url: `/admin/doc-intel${path}`, ...opts })).data;
  } catch (err) {
    throw normalizeDocIntelError(err);
  }
};

const adminDownload = async (path: string, fileName: string, mode: DownloadMode) => {
  try {
    await openOrSaveDownload(`/admin/doc-intel${path}`, fileName, mode);
  } catch (err) {
    throw normalizeDocIntelError(err);
  }
};

const adminFetch = async (path: string, fileName: string): Promise<DownloadedFile> => {
  try {
    return await fetchDownload(`/admin/doc-intel${path}`, fileName);
  } catch (err) {
    throw normalizeDocIntelError(err);
  }
};

/** The tenant admin's client: company template, org-wide reviews, every template. */
export const docIntelAdminApi = {
  generics: {
    list: (): Promise<GenericFile[]> => adminCall('get', '/generics'),
    validate: (file: PickedFile): Promise<ValidationResult> => adminCall('post', '/generics/validate', { data: form(file) }),
    upload: (file: PickedFile): Promise<GenericFile> => adminCall('post', '/generics', { data: form(file) }),
    removeActive: (): Promise<Raw> => adminCall('post', '/generics/active/remove'),
    /** Opens the download link, or saves / shares the file. */
    download: (id: string, fileName: string) => adminDownload(`/generics/${seg(id)}/download`, fileName, 'save'),
    /** The generic as a PDF (the agent API converts it), fetched to look at. */
    preview: (id: string, fileName: string): Promise<DownloadedFile> => adminFetch(`/generics/${seg(id)}/preview`, fileName),
    validateActivation: (id: string): Promise<ValidationResult> => adminCall('post', `/generics/${seg(id)}/activate/validate`),
    activate: (id: string): Promise<Raw> => adminCall('post', `/generics/${seg(id)}/activate`),
    remove: (id: string): Promise<Raw> => adminCall('delete', `/generics/${seg(id)}`),
  },
  reviews: {
    list: (): Promise<ReviewRow[]> => adminCall('get', '/template-reviews').then(mapList(shape.reviewRow)),
    get: (templateId: string): Promise<Review | null> => adminCall('get', `/template-reviews/${seg(templateId)}`).then(shape.review),
    approve: (templateId: string, versionNo: number): Promise<Raw> =>
      adminCall('post', `/template-reviews/${seg(templateId)}/approve`, { data: { versionNo } }),
    reject: (templateId: string, versionNo: number, comment: string): Promise<Raw> =>
      adminCall('post', `/template-reviews/${seg(templateId)}/reject`, { data: { versionNo, comment } }),
    /** A head's request to delete an org-wide template: {template, usage}. */
    deleteRequest: (templateId: string): Promise<Raw> => adminCall('get', `/template-reviews/${seg(templateId)}/delete`),
    approveDelete: (templateId: string): Promise<Raw> => adminCall('post', `/template-reviews/${seg(templateId)}/delete/approve`),
    rejectDelete: (templateId: string, comment: string): Promise<Raw> =>
      adminCall('post', `/template-reviews/${seg(templateId)}/delete/reject`, { data: { comment } }),
  },
  templates: {
    list: (): Promise<AdminTemplate[]> => adminCall('get', '/templates'),
    /** Served by Express from the tenant database, not forwarded to the agent API. */
    sections: (templateId: string): Promise<TemplateSections> => adminCall('get', `/templates/${seg(templateId)}/sections`),
  },
  documents: {
    get: (id: string): Promise<DocumentView | null> => adminCall('get', `/documents/${seg(id)}`).then(shape.documentView),
    revoke: (id: string, reason: string): Promise<DocumentView | null> =>
      adminCall('post', `/documents/${seg(id)}/revoke`, { data: { reason } }).then(shape.documentView),
  },
};

/* ─── feature flag ────────────────────────────────────────────── */

/**
 * Document Intelligence's extras outside the Document Space module (for now,
 * the review bell in the admin top bar) show when the build sets
 * EXPO_PUBLIC_DOC_INTEL_ENABLED=true. The backend has its own DOC_INTEL_ENABLED.
 */
export const isDocIntelEnabled = () => process.env.EXPO_PUBLIC_DOC_INTEL_ENABLED === 'true';
