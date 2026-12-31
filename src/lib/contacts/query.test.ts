import { describe, it, expect } from 'vitest';
import {
  buildPaginationMeta,
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  parseContactCreate,
  parseContactPatch,
  parseContactsQuery,
  parseLeadStatus,
  sanitizeContactPatch,
} from './query';

describe('parseLeadStatus', () => {
  it('accepts valid Lead.status values case-insensitively', () => {
    expect(parseLeadStatus('hot')).toBe('hot');
    expect(parseLeadStatus('CLOSED_WON')).toBe('closed_won');
    expect(parseLeadStatus(' closed_lost ')).toBe('closed_lost');
  });

  it('returns null for empty or unknown statuses', () => {
    expect(parseLeadStatus(null)).toBeNull();
    expect(parseLeadStatus('')).toBeNull();
    expect(parseLeadStatus('bogus')).toBeNull();
  });
});

describe('parseContactsQuery', () => {
  it('stays unpaginated when neither page nor limit is provided', () => {
    const parsed = parseContactsQuery(new URLSearchParams('stage=Hot&tag=vip&search=ann'));
    expect(parsed.paginationRequested).toBe(false);
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBeNull();
    expect(parsed.stage).toBe('Hot');
    expect(parsed.tag).toBe('vip');
    expect(parsed.search).toBe('ann');
    expect(parsed.sort).toBe('createdAt');
    expect(parsed.order).toBe('desc');
  });

  it('parses ContactList pagination, sort, order, search, and status params', () => {
    const parsed = parseContactsQuery(
      new URLSearchParams('page=2&limit=25&sort=firstName&order=asc&search=jane&status=hot')
    );
    expect(parsed.paginationRequested).toBe(true);
    expect(parsed.page).toBe(2);
    expect(parsed.limit).toBe(25);
    expect(parsed.sort).toBe('firstName');
    expect(parsed.order).toBe('asc');
    expect(parsed.search).toBe('jane');
    expect(parsed.status).toBe('hot');
  });

  it('defaults limit to 25 when page is supplied without limit', () => {
    const parsed = parseContactsQuery(new URLSearchParams('page=3'));
    expect(parsed.paginationRequested).toBe(true);
    expect(parsed.page).toBe(3);
    expect(parsed.limit).toBe(DEFAULT_PAGE_LIMIT);
  });

  it('accepts limit without page (e.g. PropertyManager limit=100) and clamps excess values', () => {
    const ok = parseContactsQuery(new URLSearchParams('limit=100'));
    expect(ok.paginationRequested).toBe(true);
    expect(ok.page).toBe(1);
    expect(ok.limit).toBe(100);

    const tooBig = parseContactsQuery(new URLSearchParams('limit=500'));
    expect(tooBig.limit).toBe(MAX_PAGE_LIMIT);
  });

  it('clamps invalid page/limit and rejects unknown sort/order/owner values', () => {
    const parsed = parseContactsQuery(
      new URLSearchParams('page=-4&limit=0&sort=passwordHash&order=sideways&owner=everyone&priority=true')
    );
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(DEFAULT_PAGE_LIMIT);
    expect(parsed.sort).toBe('createdAt');
    expect(parsed.order).toBe('desc');
    expect(parsed.owner).toBeNull();
    expect(parsed.priority).toBe(true);
  });
});

describe('buildPaginationMeta', () => {
  it('computes totalPages and handles zero totals cleanly', () => {
    expect(buildPaginationMeta(0, 1, 25)).toEqual({ page: 1, limit: 25, total: 0, totalPages: 0 });
    expect(buildPaginationMeta(51, 2, 25)).toEqual({ page: 2, limit: 25, total: 51, totalPages: 3 });
    expect(buildPaginationMeta(25, 1, 25)).toEqual({ page: 1, limit: 25, total: 25, totalPages: 1 });
  });
});

describe('sanitizeContactPatch', () => {
  it('allowlists writable Contact fields and drops non-schema fields like notes/city/tenantId', () => {
    expect(
      sanitizeContactPatch({
        firstName: '  Jane ',
        lastName: '  Doe ',
        email: 'jane@example.com',
        phone: '',
        notes: 'some note',
        city: 'Detroit',
        tenantId: 'evil-tenant',
        id: 'overwrite-id',
      })
    ).toEqual({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      phone: null,
    });
  });

  it('ignores empty firstName and handles non-object input', () => {
    expect(sanitizeContactPatch({ firstName: '   ', stage: 'Hot' })).toEqual({ stage: 'Hot' });
    expect(sanitizeContactPatch(null)).toEqual({});
    expect(sanitizeContactPatch([])).toEqual({});
  });
});

describe('parseContactCreate', () => {
  it('validates and normalizes a valid contact/lead creation payload', () => {
    const parsed = parseContactCreate({
      firstName: '  Jane ',
      lastName: '  Doe ',
      email: ' jane@example.com ',
      phone: ' 555-1234 ',
      source: ' Zillow ',
      stage: ' Hot ',
      initialTags: 'buyer, VIP, buyer',
      isLead: true,
    });
    expect(parsed).toEqual({
      ok: true,
      value: {
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@example.com',
        phone: '555-1234',
        source: 'Zillow',
        role: null,
        stage: 'Hot',
        initialTags: ['buyer', 'VIP'],
        isLead: true,
      },
    });
  });

  it('allows optional fields to be omitted and parses array tags', () => {
    const parsed = parseContactCreate({
      firstName: 'Alex',
      initialTags: ['first-time', 'vip', 'VIP'],
    });
    expect(parsed).toEqual({
      ok: true,
      value: {
        firstName: 'Alex',
        lastName: null,
        email: null,
        phone: null,
        source: null,
        role: null,
        stage: null,
        initialTags: ['first-time', 'vip'],
        isLead: false,
      },
    });
  });

  it('rejects missing firstName, invalid types, and non-object payloads', () => {
    expect(parseContactCreate({ firstName: '   ' }).ok).toBe(false);
    expect(parseContactCreate({ firstName: 'Jane', isLead: 'yes' }).ok).toBe(false);
    expect(parseContactCreate({ firstName: 'Jane', email: 123 }).ok).toBe(false);
    expect(parseContactCreate({ firstName: 'Jane', initialTags: [42] }).ok).toBe(false);
    expect(parseContactCreate(null).ok).toBe(false);
    expect(parseContactCreate([]).ok).toBe(false);
  });
});

describe('parseContactPatch', () => {
  it('validates allowed contact updates and optional activity notes', () => {
    const parsed = parseContactPatch({
      firstName: '  Jane ',
      lastName: '',
      email: 'jane@example.com',
      phone: null,
      notes: '  Called regarding open house ',
      tenantId: 'evil',
    });
    expect(parsed).toEqual({
      ok: true,
      value: {
        contactData: {
          firstName: 'Jane',
          lastName: null,
          email: 'jane@example.com',
          phone: null,
        },
        notes: 'Called regarding open house',
      },
    });
  });

  it('allows note-only patches and rejects whitespace firstName or empty patches', () => {
    expect(parseContactPatch({ notes: 'Followed up' })).toEqual({
      ok: true,
      value: { contactData: {}, notes: 'Followed up' },
    });
    expect(parseContactPatch({ firstName: '   ' }).ok).toBe(false);
    expect(parseContactPatch({ notes: '   ' }).ok).toBe(false);
    expect(parseContactPatch({ tenantId: 'evil' }).ok).toBe(false);
    expect(parseContactPatch(null).ok).toBe(false);
  });
});
