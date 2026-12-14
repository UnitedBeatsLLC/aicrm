/**
 * C1 saved-view tabs — reusable slices of the contacts list.
 *
 * WHY THIS DEFINITION (same discipline as `automation-share.ts` /
 * `reporting/operational.ts` / `scoring/lead-score.ts`): a saved view is a
 * *named, normalized criteria object* the contacts API can execute. Every field
 * maps to a query the product already supports (or gains here) — no invented
 * columns. `priority` is defined from real `Lead` fields (status `hot` or
 * timeline `immediate`), not from a derived score, so the filter is exact
 * server-side and does not depend on the C10 compute pass.
 *
 * Honesty notes:
 * 1. `company` and `all` are the same slice today: the contacts query is already
 *    tenant-scoped, and the schema has no per-branch partition below tenant.
 *    They stay distinct tabs because the spec distinguishes them and because a
 *    future brokerage split should not have to rename tabs.
 * 2. `owner` values map to `Contact.agentId`: `mine` needs the session's
 *    `agentId` (JWT `SessionPayload.agentId`). Without one, `mine` is not
 *    computable and the caller must not silently widen it to "all".
 */

export type BuiltinViewId = 'all' | 'company' | 'mine' | 'priority' | 'unassigned';

export interface SegmentCriteria {
  /** Contact.stage exact match (e.g. "New Lead", "Hot"). */
  stage?: string | null;
  /** Tag name exact match. */
  tag?: string | null;
  /** Ownership slice. `mine` requires the session agentId at execution time. */
  owner?: 'mine' | 'unassigned' | 'any';
  /** Lead.status === 'hot' OR Lead.timeline === 'immediate'. */
  priority?: boolean;
  /** Case-insensitive substring over name / email / phone / city. */
  search?: string | null;
}

export interface SavedView {
  id: string;
  name: string;
  criteria: SegmentCriteria;
  /** True for the five hard-coded tabs, false for user-saved Segment rows. */
  builtin: boolean;
}

export interface BuiltinView {
  id: BuiltinViewId;
  name: string;
  criteria: SegmentCriteria;
}

/** The five spec tabs. `company`/`all` equivalence is documented above. */
export const BUILTIN_VIEWS: BuiltinView[] = [
  { id: 'all', name: 'All', criteria: {} },
  { id: 'company', name: 'Company', criteria: {} },
  { id: 'mine', name: 'My', criteria: { owner: 'mine' } },
  { id: 'priority', name: 'Priority', criteria: { priority: true } },
  { id: 'unassigned', name: 'Unassigned', criteria: { owner: 'unassigned' } },
];

/**
 * Normalize untrusted JSON (e.g. `Segment.criteria`) into a criteria object.
 * Unknown keys are dropped rather than guessed at; empty strings become null.
 */
export function normalizeCriteria(raw: unknown): SegmentCriteria {
  const out: SegmentCriteria = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const r = raw as Record<string, unknown>;

  const str = (v: unknown): string | null =>
    typeof v === 'string' && v.trim() !== '' ? v.trim() : null;

  const stage = str(r.stage);
  if (stage != null) out.stage = stage;

  const tag = str(r.tag);
  if (tag != null) out.tag = tag;

  const search = str(r.search);
  if (search != null) out.search = search;

  if (r.owner === 'mine' || r.owner === 'unassigned' || r.owner === 'any') {
    out.owner = r.owner;
  }

  if (r.priority === true) out.priority = true;

  return out;
}

/**
 * True when the criteria is an empty slice (matches every row in the tenant).
 * Used to decide whether the list needs a server round-trip filter at all.
 */
export function isEmptyCriteria(c: SegmentCriteria): boolean {
  return (
    c.stage == null &&
    c.tag == null &&
    (c.owner == null || c.owner === 'any') &&
    c.priority !== true &&
    c.search == null
  );
}

/** Query params the contacts API understands for this criteria. */
export interface ContactsQuery {
  stage?: string;
  tag?: string;
  owner?: 'mine' | 'unassigned';
  priority?: 'true';
  search?: string;
}

/**
 * Map criteria to contacts-API query params.
 * Returns `null` when the criteria cannot be executed (e.g. `mine` without an
 * agentId) — the caller must surface that instead of falling back to "all".
 */
export function criteriaToQuery(
  criteria: SegmentCriteria,
  sessionAgentId?: string | null
): ContactsQuery | null {
  const q: ContactsQuery = {};

  if (criteria.stage != null) q.stage = criteria.stage;
  if (criteria.tag != null) q.tag = criteria.tag;
  if (criteria.search != null) q.search = criteria.search;
  if (criteria.priority === true) q.priority = 'true';

  if (criteria.owner === 'mine') {
    if (!sessionAgentId) return null; // do not silently widen to "all"
    q.owner = 'mine';
  } else if (criteria.owner === 'unassigned') {
    q.owner = 'unassigned';
  }

  return q;
}

/** Serialize criteria for `Segment.criteria` (JSON column). */
export function serializeCriteria(criteria: SegmentCriteria): SegmentCriteria {
  // normalizeCriteria is idempotent; round-tripping drops junk keys.
  return normalizeCriteria(criteria);
}
