export const LEAD_STATUSES = [
  'new',
  'active',
  'hot',
  'cold',
  'closed_won',
  'closed_lost',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const CONTACT_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'firstName',
  'lastName',
  'email',
  'stage',
  'source',
] as const;

export type ContactSortField = (typeof CONTACT_SORT_FIELDS)[number];

export const DEFAULT_PAGE_LIMIT = 25;
export const MAX_PAGE_LIMIT = 100;

export interface ParsedContactsQuery {
  stage: string | null;
  tag: string | null;
  owner: 'mine' | 'unassigned' | null;
  priority: boolean;
  search: string | null;
  status: LeadStatus | null;
  paginationRequested: boolean;
  page: number;
  limit: number | null;
  sort: ContactSortField;
  order: 'asc' | 'desc';
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function parsePositiveInt(raw: string | null, fallback: number, max?: number): number {
  if (raw == null || raw.trim() === '') return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return max != null ? Math.min(parsed, max) : parsed;
}

export function parseLeadStatus(raw: string | null): LeadStatus | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  return (LEAD_STATUSES as readonly string[]).includes(trimmed)
    ? (trimmed as LeadStatus)
    : null;
}

export function parseContactsQuery(searchParams: URLSearchParams): ParsedContactsQuery {
  const stageRaw = searchParams.get('stage')?.trim() || null;
  const tagRaw = searchParams.get('tag')?.trim() || null;
  const ownerRaw = searchParams.get('owner')?.trim() || null;
  const owner: 'mine' | 'unassigned' | null =
    ownerRaw === 'mine' || ownerRaw === 'unassigned' ? ownerRaw : null;
  const priority = searchParams.get('priority') === 'true';
  const searchRaw = searchParams.get('search')?.trim() || null;
  const status = parseLeadStatus(searchParams.get('status'));

  const hasPage = searchParams.has('page');
  const hasLimit = searchParams.has('limit');
  const paginationRequested = hasPage || hasLimit;

  const page = hasPage ? parsePositiveInt(searchParams.get('page'), 1) : 1;
  let limit: number | null = null;
  if (hasLimit) {
    limit = parsePositiveInt(searchParams.get('limit'), DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT);
  } else if (hasPage) {
    limit = DEFAULT_PAGE_LIMIT;
  }

  const sortRaw = searchParams.get('sort')?.trim() || '';
  const sort: ContactSortField = (CONTACT_SORT_FIELDS as readonly string[]).includes(sortRaw)
    ? (sortRaw as ContactSortField)
    : 'createdAt';

  const orderRaw = searchParams.get('order')?.trim().toLowerCase();
  const order: 'asc' | 'desc' = orderRaw === 'asc' ? 'asc' : 'desc';

  return {
    stage: stageRaw,
    tag: tagRaw,
    owner,
    priority,
    search: searchRaw,
    status,
    paginationRequested,
    page,
    limit,
    sort,
    order,
  };
}

export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  const safeTotal = Number.isFinite(total) && total >= 0 ? Math.floor(total) : 0;
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  const safeLimit = Number.isFinite(limit) && limit >= 1 ? Math.floor(limit) : DEFAULT_PAGE_LIMIT;
  return {
    page: safePage,
    limit: safeLimit,
    total: safeTotal,
    totalPages: safeTotal === 0 ? 0 : Math.ceil(safeTotal / safeLimit),
  };
}

const NULLABLE_CONTACT_FIELDS = new Set(['lastName', 'email', 'phone', 'source', 'role']);

/** Allowlist of Contact columns writable via PATCH /api/contacts/[id]. */
export function sanitizeContactPatch(raw: unknown): Record<string, string | null> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const body = raw as Record<string, unknown>;
  const out: Record<string, string | null> = {};

  if (typeof body.firstName === 'string') {
    const trimmed = body.firstName.trim();
    if (trimmed) out.firstName = trimmed;
  }
  for (const key of ['lastName', 'email', 'phone', 'stage', 'source', 'role']) {
    if (!(key in body)) continue;
    const val = body[key];
    if (val === null) {
      if (NULLABLE_CONTACT_FIELDS.has(key)) out[key] = null;
    } else if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed) {
        out[key] = trimmed;
      } else if (NULLABLE_CONTACT_FIELDS.has(key)) {
        out[key] = null;
      }
    }
  }
  return out;
}
