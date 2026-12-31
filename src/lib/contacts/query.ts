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

export type ContactValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export interface ParsedContactCreate {
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  role: string | null;
  stage: string | null;
  initialTags: string[];
  isLead: boolean;
}

function parseNullableTrimmedString(
  raw: unknown,
  field: string,
  maxLen = 200
): ContactValidationResult<string | null> {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (typeof raw !== 'string') {
    return { ok: false, error: `${field} must be a string or null` };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > maxLen) {
    return { ok: false, error: `${field} must be ${maxLen} characters or fewer` };
  }
  return { ok: true, value: trimmed };
}

function parseInitialTags(raw: unknown): ContactValidationResult<string[]> {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: [] };
  }
  let items: string[];
  if (typeof raw === 'string') {
    items = raw.split(/[|,]/);
  } else if (Array.isArray(raw)) {
    items = [];
    for (const item of raw) {
      if (typeof item !== 'string') {
        return { ok: false, error: 'initialTags must contain only strings' };
      }
      items.push(item);
    }
  } else {
    return { ok: false, error: 'initialTags must be an array of strings or a comma-separated string' };
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (trimmed.length > 60) {
      return { ok: false, error: 'Each tag must be 60 characters or fewer' };
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  if (out.length > 50) {
    return { ok: false, error: 'A contact cannot have more than 50 tags' };
  }
  return { ok: true, value: out };
}

export function parseContactCreate(raw: unknown): ContactValidationResult<ParsedContactCreate> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const body = raw as Record<string, unknown>;

  if (typeof body.firstName !== 'string' || !body.firstName.trim()) {
    return { ok: false, error: 'First name is required' };
  }
  const firstName = body.firstName.trim();
  if (firstName.length > 120) {
    return { ok: false, error: 'First name must be 120 characters or fewer' };
  }

  const lastName = parseNullableTrimmedString(body.lastName, 'lastName', 120);
  if (!lastName.ok) return lastName;
  const email = parseNullableTrimmedString(body.email, 'email', 254);
  if (!email.ok) return email;
  const phone = parseNullableTrimmedString(body.phone, 'phone', 60);
  if (!phone.ok) return phone;
  const source = parseNullableTrimmedString(body.source, 'source', 120);
  if (!source.ok) return source;
  const role = parseNullableTrimmedString(body.role, 'role', 60);
  if (!role.ok) return role;
  const stage = parseNullableTrimmedString(body.stage, 'stage', 80);
  if (!stage.ok) return stage;
  const tags = parseInitialTags(body.initialTags);
  if (!tags.ok) return tags;

  let isLead = false;
  if (body.isLead !== undefined && body.isLead !== null) {
    if (typeof body.isLead !== 'boolean') {
      return { ok: false, error: 'isLead must be a boolean' };
    }
    isLead = body.isLead;
  }

  return {
    ok: true,
    value: {
      firstName,
      lastName: lastName.value,
      email: email.value,
      phone: phone.value,
      source: source.value,
      role: role.value,
      stage: stage.value,
      initialTags: tags.value,
      isLead,
    },
  };
}

export interface ParsedContactPatch {
  contactData: Record<string, string | null>;
  notes: string | null;
}

export function parseContactPatch(raw: unknown): ContactValidationResult<ParsedContactPatch> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const body = raw as Record<string, unknown>;
  const contactData: Record<string, string | null> = {};

  if ('firstName' in body && body.firstName !== undefined) {
    if (typeof body.firstName !== 'string' || !body.firstName.trim()) {
      return { ok: false, error: 'First name is required' };
    }
    const trimmed = body.firstName.trim();
    if (trimmed.length > 120) {
      return { ok: false, error: 'First name must be 120 characters or fewer' };
    }
    contactData.firstName = trimmed;
  }

  const nullableSpecs: Array<{ key: string; maxLen: number }> = [
    { key: 'lastName', maxLen: 120 },
    { key: 'email', maxLen: 254 },
    { key: 'phone', maxLen: 60 },
    { key: 'stage', maxLen: 80 },
    { key: 'source', maxLen: 120 },
    { key: 'role', maxLen: 60 },
  ];

  for (const spec of nullableSpecs) {
    if (!(spec.key in body) || body[spec.key] === undefined) continue;
    const parsed = parseNullableTrimmedString(body[spec.key], spec.key, spec.maxLen);
    if (!parsed.ok) return parsed;
    contactData[spec.key] = parsed.value;
  }

  let notes: string | null = null;
  if ('notes' in body && body.notes !== undefined) {
    if (body.notes === null) {
      notes = null;
    } else if (typeof body.notes === 'string') {
      const trimmed = body.notes.trim();
      if (trimmed.length > 4000) {
        return { ok: false, error: 'Note must be 4000 characters or fewer' };
      }
      notes = trimmed || null;
    } else {
      return { ok: false, error: 'notes must be a string or null' };
    }
  }

  if (Object.keys(contactData).length === 0 && !notes) {
    return { ok: false, error: 'No valid fields to update' };
  }

  return { ok: true, value: { contactData, notes } };
}
