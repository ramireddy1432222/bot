/**
 * Response shapes: what the agent API sends → what the Document Space screens read.
 *
 * TypeScript port of the web app's docIntelShapes.js. The agent API's response
 * models (botsplanet-intelligence, feature/doc_intel/models/api.py) → the
 * shapes the Doc Intelligence screens read. Kept in one place so a change on
 * the agent API side is one edit here. Each function accepts an
 * already-adapted value unchanged (idempotent), so passing a value through
 * twice is harmless.
 */

/** A value as the agent API sends it. Fields are read by name and typed in the shapes below. */
export type Raw = Record<string, any>;

const noneToNull = <T>(v: T | 'none' | null | undefined): T | null => (v === 'none' ? null : (v ?? null));

/* ─── types the screens read ──────────────────────────────────── */

export type Department = { departmentId: string; name: string; hasHod?: boolean; departmentName: string; [key: string]: unknown };

export type TemplateItem = {
  kind: string;
  sectionId?: string;
  title?: string;
  /** A spot's invitation status. */
  status?: string | null;
  clonedFrom?: string | true | null;
  [key: string]: unknown;
};

export type TemplateVersion = { versionNo?: number; items: TemplateItem[]; [key: string]: unknown };

export type TemplateDetail = {
  templateId: string;
  domainDepartmentName?: string;
  latestPublishedVersionNo?: number;
  liveVersionNo?: number;
  revision?: number;
  headingLevels?: number;
  canManage?: boolean;
  /** The draft, if there is one. */
  working: TemplateVersion | null;
  /** The live version, shown when there's no draft. */
  published?: TemplateVersion | null;
  [key: string]: unknown;
};

/** One field or text change inside a diff item. */
export type Change = Raw;

export type DiffItem = {
  kind?: string;
  title?: string;
  /** "added" | "removed" | "changed" | … */
  change: string;
  fields: Change[];
  text: Change[];
  departmentName?: string;
  [key: string]: unknown;
};

export type VersionDiff = { baseVersionNo: number | null; targetVersionNo: number; settings: Change[]; items: DiffItem[] };

/** A row in the admin's review queue. */
export type ReviewRow = {
  templateId: string;
  /** "delete": a head asks to delete an org-wide template. "version": a version waiting to go live. */
  kind: 'delete' | 'version';
  templateName: string;
  departmentName?: string;
  versionNo: number | null;
  submittedByName: string;
  submittedAt: string | null;
  [key: string]: unknown;
};

export type Review = { version: TemplateVersion | null; diff: VersionDiff | null; [key: string]: unknown };

export type Provenance = { source?: string; ref?: string; readAt?: string };

export type ApprovalDecision = 'approved' | 'rejected' | 'pending' | 'waiting' | 'not_needed';

export type Approver = { agentId: string; name: string; roleName: string };

export type RoundApprover = Approver & {
  order?: number;
  stepLabel?: string;
  signs?: boolean;
  decision: ApprovalDecision | string;
  comment: string | null;
  decidedAt: string | null;
};

export type ApprovalRound = {
  roundNo: number;
  documentVersion: number;
  outcome: string;
  /** True when the round followed the template's approval steps. */
  byRoute?: boolean;
  approvers: RoundApprover[];
};

export type DocumentRow = {
  documentId: string;
  title?: string;
  /** The author's username. */
  authorName: string;
  postStatus: string | null;
  outdated?: { isOutdated: boolean; [key: string]: unknown };
  myDecision?: 'pending' | 'decided' | string;
  latestRound?: ApprovalRound;
  [key: string]: unknown;
};

export type OutlineField = { key: string; label: string };

export type OutlineNode = {
  itemId: string;
  number: string | number | null;
  level: number;
  title: string;
  type: string;
  ownerDepartmentName?: string;
  required?: boolean;
  omitted: boolean;
  display?: string;
  contentHtml: string;
  fields: OutlineField[];
  /** One object per entry: field key → value, or `{ value, provenance }` when it was read from a source. */
  entries: Record<string, unknown>[];
  children: OutlineNode[];
};

export type GenericBlank = { key: string; label: string; value: unknown; auto: boolean; missing: boolean };

export type DocumentView = {
  documentId: string;
  documentNumber?: string;
  title: string;
  status: string;
  postStatus: string | null;
  version: number;
  activeVersion: number | null;
  revision: number;
  updatedAt?: string;
  createdAt?: string;
  lastConversationId: string | null;
  owner: { agentId?: string; userId?: string; name?: string };
  supersedes: { documentId: string } | null;
  supersededBy: { documentId: string } | null;
  revokedReason: string | null;
  template?: Raw;
  outline: OutlineNode[];
  genericBlanks: GenericBlank[];
  checks?: Raw;
  outdated?: Raw;
  print?: Raw;
  finalPdf?: Raw;
  approval: { approvers: Approver[]; rounds: ApprovalRound[] };
  permissions: Raw & { isOwner: boolean };
};

export type InboxTask = { entityType?: string; entityId?: string; updatedAt?: string; [key: string]: unknown };
export type Inbox = { tasks: InboxTask[]; [key: string]: unknown };

export type WorkingSection = { contentMarkdown: string; contentHtml: string; [key: string]: unknown };
export type Submission = { sections: WorkingSection[]; [key: string]: unknown };
export type HistoryEntry = { actorName: string; [key: string]: unknown };

/**
 * One flat invitation view. The invited side has `workingSections` (and
 * `outline`, `canEdit`, …); the inviter's side has `submittedSections`,
 * `acceptedSections`, `canAccept` and `canReturn`.
 */
export type InvitationView = {
  history: HistoryEntry[];
  submissions: Submission[];
  submittedSections?: WorkingSection[];
  acceptedSections?: WorkingSection[];
  canAccept?: boolean;
  canReturn?: boolean;
  outline?: {
    items: {
      kind: string;
      title: string;
      type: string;
      guidance?: string;
      contentHtml?: string;
      isMySpot: boolean;
      departmentName?: string;
    }[];
  };
  workingSections?: WorkingSection[];
  referenceSections?: WorkingSection[] | null;
  canEdit?: boolean;
  canSubmit?: boolean;
  canDecline?: boolean;
  [key: string]: unknown;
};

/* ─── directory ───────────────────────────────────────────────── */

/** DepartmentView {departmentId, name, hasHod} → + departmentName. */
const department = (d: Raw): Department => ({ ...d, departmentId: d.departmentId, name: d.name, departmentName: d.departmentName ?? d.name });

/* ─── templates ───────────────────────────────────────────────── */

/** A template item: spots read their invitation status as `status`. */
function templateItem(it: Raw): TemplateItem {
  if (it?.kind !== 'spot') return it as TemplateItem;
  return {
    ...it,
    kind: it.kind,
    status: it.status ?? it.invitationStatus ?? null,
    clonedFrom: it.clonedFrom ?? (it.acceptedViaClone ? it.copiedFrom?.templateId || true : null),
  };
}

const version = (v: Raw | null | undefined): TemplateVersion | null =>
  v ? { ...v, items: ((v.items as Raw[]) || []).map(templateItem) } : null;

/**
 * TemplateDetailView → builder model. `published` (the live version, used
 * when there's no draft) is attached by the client from GET …/versions/{n}.
 * A TemplatePublicView (someone who doesn't manage it) becomes a read-only
 * detail with its outline as the published items.
 */
function templateDetail(t: Raw | null | undefined, published?: Raw | null): TemplateDetail | null {
  if (!t) return null;
  if (Array.isArray(t.outline) && t.revision === undefined) {
    return {
      templateId: t.templateId,
      domainDepartmentName: t.domainDepartmentName,
      latestPublishedVersionNo: t.versionNo,
      headingLevels: 1,
      canManage: false,
      working: null,
      published: {
        versionNo: t.versionNo,
        settings: { name: t.name, scope: t.scope, gated: t.gated },
        items: (t.outline as Raw[]).map((o) => ({
          kind: 'section',
          sectionId: o.sectionId,
          title: o.title,
          type: o.type,
          guidance: o.guidance || '',
          required: o.required,
          maxDepth: o.maxDepth ?? 0,
          display: o.display || 'table',
          blanks: o.blanks || [],
          ownerDepartmentName: o.ownerDepartmentName,
        })),
      },
    };
  }
  return {
    ...t,
    templateId: t.templateId,
    working: version(t.working),
    ...(published !== undefined ? { published: version(published) } : {}),
  };
}

const templateVersion = version;

/** VersionDiff → the diff view's model. */
function versionDiff(d: Raw | null | undefined): VersionDiff | null {
  if (!d) return null;
  return {
    baseVersionNo: d.baseVersionNo ?? null,
    targetVersionNo: d.targetVersionNo,
    settings: d.settings ?? d.settingsChanges ?? [],
    items: ((d.items as Raw[]) || []).map((it) => ({
      ...it,
      change: it.change === 'modified' ? 'changed' : it.change,
      fields: it.fields ?? it.fieldChanges ?? [],
      text: it.text ?? it.textChanges ?? [],
      departmentName: it.departmentName ?? (it.kind === 'spot' ? it.title : undefined),
    })),
  };
}

/**
 * A TemplateSummaryView in the admin's review queue → the review list row.
 * `kind` is "delete" for a head's request to delete an org-wide template,
 * else "version" (a version waiting to go live).
 */
const reviewRow = (t: Raw): ReviewRow => {
  const del = !!t.deleteRequest && t.working?.status !== 'pending_admin_approval';
  return {
    ...t,
    templateId: t.templateId,
    kind: del ? 'delete' : 'version',
    templateName: t.templateName ?? t.name,
    departmentName: t.departmentName ?? t.domainDepartmentName,
    versionNo: del ? null : (t.versionNo ?? t.working?.versionNo ?? null),
    submittedByName: del
      ? t.deleteRequest.requestedByName || ''
      : (t.submittedByName ?? t.working?.submittedForApprovalByName ?? ''),
    submittedAt: del ? (t.deleteRequest.requestedAt ?? null) : (t.submittedAt ?? t.working?.submittedForApprovalAt ?? null),
  };
};

/** TemplateReviewView: its version and diff, adapted. */
const review = (r: Raw | null | undefined): Review | null =>
  r ? { ...r, version: version(r.version), diff: versionDiff(r.diff) } : null;

/* ─── documents ───────────────────────────────────────────────── */

const STEP_DECISION: Record<string, ApprovalDecision> = {
  approved: 'approved',
  rejected: 'rejected',
  current: 'pending',
  waiting: 'waiting',
  not_needed: 'not_needed',
};

const approver = (a: Raw): Approver => ({ agentId: a.agentId, name: a.name ?? a.displayName, roleName: a.roleName || '' });

/**
 * A round that followed the template's approval steps → one "approver" per
 * step, in order: who decided it (or the step's role while it waits), its
 * status, and whether it signs.
 */
function stepRound(r: Raw): ApprovalRound {
  const byStep = new Map<string, Raw>(
    (r.decisions as Raw[]).flatMap((d) => ((d.stepIds as string[]) || []).map((id) => [id, d] as [string, Raw])),
  );
  return {
    roundNo: r.roundNo,
    documentVersion: r.documentVersion,
    outcome: r.outcome,
    byRoute: true,
    approvers: (r.steps as Raw[]).map((s, i) => {
      const d = byStep.get(s.stepId);
      return {
        agentId: s.stepId,
        order: i + 1,
        name: s.decidedByName || s.label,
        roleName: s.decidedByName ? s.label : '',
        stepLabel: s.label,
        signs: !!s.signs,
        decision: STEP_DECISION[s.status] || 'pending',
        comment: d?.comment || null,
        decidedAt: s.decidedAt || null,
      };
    }),
  };
}

function approvalRound(r: Raw): ApprovalRound {
  if (!r.decisions) return r as ApprovalRound;
  if (r.steps?.length) return stepRound(r);
  const byAgent = new Map<string, Raw>((r.decisions as Raw[]).map((d) => [String(d.agentId), d]));
  // A rejection closes the round, so anyone who hadn't decided no longer has to.
  const undecided: ApprovalDecision = r.outcome === 'pending' ? 'pending' : 'not_needed';
  return {
    roundNo: r.roundNo,
    documentVersion: r.documentVersion,
    outcome: r.outcome,
    approvers: ((r.approvers as Raw[]) || []).map((a) => {
      const d = byAgent.get(String(a.agentId));
      return { ...approver(a), decision: d?.decision || undecided, comment: d?.comment || null, decidedAt: d?.at || null };
    }),
  };
}

/** DocumentSummaryView → list row. */
const documentRow = (d: Raw): DocumentRow => ({
  ...d,
  documentId: d.documentId,
  authorName: d.authorName || '', // the author's username
  postStatus: noneToNull(d.postStatus),
  outdated: typeof d.outdated === 'boolean' ? { isOutdated: d.outdated } : d.outdated,
  myDecision: d.myDecision ?? (d.myDecisionPending === undefined ? undefined : d.myDecisionPending ? 'pending' : 'decided'),
  latestRound: d.latestRound ? approvalRound(d.latestRound) : d.latestRound,
});

const provenanceFor = (rows: Raw[] | undefined, key: string) =>
  (rows || []).find((r) => {
    const t = String(r.target || '');
    return t === key || t.endsWith(`.${key}`) || t.endsWith(`[${key}]`);
  });

const provenance = (r: Raw | undefined): Provenance | null =>
  r ? { source: r.sourceSystem ?? r.source, ref: r.reference ?? r.ref, readAt: r.readAt } : null;

/** OutlineNode (a flat list, depth in `level`) → the outline view's node. */
function outlineNode(n: Raw): OutlineNode {
  if (n.type !== undefined && n.kind === undefined) return n as OutlineNode; // already adapted
  const fields: OutlineField[] = ((n.blanks as Raw[]) || []).map((b) => ({ key: b.key, label: b.label }));
  return {
    itemId: n.subId ? `${n.sectionId}:${n.subId}` : n.sectionId,
    number: n.number ?? null,
    level: n.level || 1,
    title: n.title,
    type: n.kind,
    ownerDepartmentName: n.ownerDepartmentName,
    required: n.required,
    omitted: !!n.omitted,
    display: n.display,
    contentHtml: n.contentHtml || '',
    fields,
    entries: ((n.entries as Raw[]) || []).map((e) =>
      Object.fromEntries(
        fields.map((f) => {
          const value = e.values?.[f.key];
          const p = provenanceFor(e.provenance, f.key);
          return [f.key, p ? { value, provenance: provenance(p) } : value];
        }),
      ),
    ),
    children: [],
  };
}

/** DocumentView ({document, template, outline, …}) → one flat document. */
function documentView(v: Raw | null | undefined): DocumentView | null {
  if (!v) return null;
  if (!v.document) return v as DocumentView; // already adapted
  const h = v.document as Raw;
  return {
    documentId: h.documentId,
    documentNumber: h.documentNumber,
    title: h.title,
    status: h.status,
    postStatus: noneToNull(h.postStatus),
    version: h.version,
    activeVersion: h.activeVersion ?? null,
    revision: h.revision,
    updatedAt: h.updatedAt,
    createdAt: h.createdAt,
    lastConversationId: h.lastConversationId ?? null,
    // The author's username; an agent API without `authorName` still sends the display name.
    owner: { agentId: h.ownerAgentId, userId: h.ownerUserId, name: 'authorName' in h ? h.authorName : h.authorDisplayName },
    supersedes: h.supersedesDocumentId ? { documentId: h.supersedesDocumentId } : null,
    supersededBy: h.supersededByDocumentId ? { documentId: h.supersededByDocumentId } : null,
    revokedReason: h.revokeReason ?? null,
    template: v.template,
    outline: ((v.outline as Raw[]) || []).map(outlineNode),
    genericBlanks: ((v.genericBlanks as Raw[]) || []).map((b) => ({
      key: b.key,
      label: b.label,
      value: b.value,
      auto: !!b.autoFilled,
      missing: !b.autoFilled && !b.value,
    })),
    checks: v.checks,
    outdated: v.outdated,
    print: v.print,
    finalPdf: v.finalPdf,
    approval: {
      approvers: ((v.approval?.approvers as Raw[]) || []).map(approver),
      rounds: ((v.approval?.rounds as Raw[]) || []).map(approvalRound),
    },
    permissions: { ...v.permissions, isOwner: !!v.permissions?.canEdit },
  };
}

/* ─── inbox ───────────────────────────────────────────────────── */

/** InboxView: each task's `entity` → entityType / entityId. */
const inbox = (v: Raw | null | undefined): Inbox | null =>
  v
    ? {
        ...v,
        tasks: ((v.tasks as Raw[]) || []).map((t) => ({
          ...t,
          entityType: t.entityType ?? t.entity?.type,
          entityId: t.entityId ?? t.entity?.id,
          updatedAt: t.updatedAt ?? t.createdAt,
        })),
      }
    : null;

/* ─── invitations ─────────────────────────────────────────────── */

/**
 * Who did an invitation step, for people to read: "Ravi (HR head)",
 * "Ravi's agent (HR head)", "Admin", "System". The server sends the name and
 * department; a person with no name found has left the company.
 */
const historyActor = (e: Raw): string => {
  if (e.by === 'system') return 'System';
  if (e.by === 'admin') return e.actorName || 'Admin';
  const person = e.actorName || (e.departmentName ? 'Former user' : 'Head of department');
  const who = e.by === 'agent' ? `${person}'s agent` : person;
  return e.departmentName ? `${who} (${e.departmentName} head)` : who;
};

const workingSection = (s: Raw): WorkingSection => ({
  ...s,
  contentMarkdown: s.contentMarkdown ?? '',
  contentHtml: s.contentHtml ?? s.content ?? '',
});

const submission = (s: Raw): Submission => ({ ...s, sections: ((s.sections as Raw[]) || []).map(workingSection) });

/**
 * InvitedInvitationView / InviterInvitationView ({invitation, …}) → one flat
 * view. Only the invited view carries `workingSections`, which is how the
 * screen tells them apart.
 */
function invitationView(v: Raw | null | undefined): InvitationView | null {
  if (!v) return null;
  if (!v.invitation) return v as InvitationView; // already adapted
  const h = v.invitation as Raw;
  const base = {
    ...h,
    history: ((h.history as Raw[]) || []).map((e) => ({ ...e, actorName: historyActor(e) })),
    submissions: ((v.submissions as Raw[]) || []).map(submission),
  };
  if (!Array.isArray(v.workingSections)) {
    return {
      ...base,
      submittedSections: ((v.submittedSections as Raw[]) || []).map(workingSection),
      acceptedSections: ((v.acceptedSections as Raw[]) || []).map(workingSection),
      canAccept: v.canAccept,
      canReturn: v.canReturn,
    };
  }
  return {
    ...base,
    outline: {
      items: ((v.outline as Raw[]) || []).map((o) => ({
        kind: o.kind,
        title: o.title,
        type: o.type,
        guidance: o.guidance,
        contentHtml: o.lockedContentHtml,
        isMySpot: !!o.isMySpot,
        departmentName: o.spotDepartmentName,
      })),
    },
    workingSections: (v.workingSections as Raw[]).map(workingSection),
    referenceSections: v.referenceSections ? (v.referenceSections as Raw[]).map(workingSection) : null,
    canEdit: v.canEdit,
    canSubmit: v.canSubmit,
    canDecline: v.canDecline,
  };
}

/** The shapes above, under the name the clients use. */
export const shape = {
  department,
  templateItem,
  templateDetail,
  templateVersion,
  versionDiff,
  reviewRow,
  review,
  documentRow,
  documentView,
  inbox,
  invitationView,
};
