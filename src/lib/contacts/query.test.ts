import { describe, it, expect } from 'vitest';
import {
  buildPaginationMeta,
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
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
