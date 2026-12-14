import { describe, it, expect } from 'vitest';
import {
  BUILTIN_VIEWS,
  normalizeCriteria,
  isEmptyCriteria,
  criteriaToQuery,
  serializeCriteria,
} from './criteria';

describe('BUILTIN_VIEWS', () => {
  it('has the five spec tabs: All / Company / My / Priority / Unassigned', () => {
    expect(BUILTIN_VIEWS.map((v) => v.id)).toEqual([
      'all',
      'company',
      'mine',
      'priority',
      'unassigned',
    ]);
    expect(BUILTIN_VIEWS.map((v) => v.name)).toEqual([
      'All',
      'Company',
      'My',
      'Priority',
      'Unassigned',
    ]);
  });

  it('all and company are the same slice today (documented)', () => {
    const all = BUILTIN_VIEWS.find((v) => v.id === 'all')!;
    const company = BUILTIN_VIEWS.find((v) => v.id === 'company')!;
    expect(company.criteria).toEqual(all.criteria);
    expect(isEmptyCriteria(all.criteria)).toBe(true);
    expect(isEmptyCriteria(company.criteria)).toBe(true);
  });

  it('priority is defined from real Lead fields, not the score', () => {
    const priority = BUILTIN_VIEWS.find((v) => v.id === 'priority')!;
    expect(priority.criteria.priority).toBe(true);
    expect(priority.criteria.stage).toBeUndefined();
  });
});

describe('normalizeCriteria', () => {
  it('drops unknown keys and empty strings', () => {
    const c = normalizeCriteria({
      stage: '  Hot ',
      tag: '',
      bogus: 'nope',
      owner: 'mine',
      priority: true,
      search: '  detroit ',
    });
    expect(c).toEqual({
      stage: 'Hot',
      owner: 'mine',
      priority: true,
      search: 'detroit',
    });
    expect(c.tag).toBeUndefined();
    expect((c as Record<string, unknown>).bogus).toBeUndefined();
  });

  it('rejects non-object / array input without throwing', () => {
    expect(normalizeCriteria(null)).toEqual({});
    expect(normalizeCriteria('x')).toEqual({});
    expect(normalizeCriteria([1, 2])).toEqual({});
  });

  it('drops invalid owner values', () => {
    expect(normalizeCriteria({ owner: 'everyone' }).owner).toBeUndefined();
    expect(normalizeCriteria({ owner: 'unassigned' }).owner).toBe('unassigned');
  });

  it('does not accept truthy non-boolean priority', () => {
    expect(normalizeCriteria({ priority: 'true' }).priority).toBeUndefined();
    expect(normalizeCriteria({ priority: 1 }).priority).toBeUndefined();
    expect(normalizeCriteria({ priority: true }).priority).toBe(true);
  });
});

describe('isEmptyCriteria', () => {
  it('treats explicit "any" owner as empty', () => {
    expect(isEmptyCriteria({ owner: 'any' })).toBe(true);
    expect(isEmptyCriteria({})).toBe(true);
    expect(isEmptyCriteria({ owner: 'mine' })).toBe(false);
    expect(isEmptyCriteria({ priority: true })).toBe(false);
    expect(isEmptyCriteria({ stage: 'Hot' })).toBe(false);
  });
});

describe('criteriaToQuery', () => {
  it('maps every criteria field to a query param', () => {
    const q = criteriaToQuery(
      { stage: 'Hot', tag: 'vip', search: 'ann', priority: true, owner: 'unassigned' },
      'agent-1'
    );
    expect(q).toEqual({
      stage: 'Hot',
      tag: 'vip',
      search: 'ann',
      priority: 'true',
      owner: 'unassigned',
    });
  });

  it('returns null for mine without a session agentId — never widen to all', () => {
    expect(criteriaToQuery({ owner: 'mine' }, null)).toBeNull();
    expect(criteriaToQuery({ owner: 'mine' }, undefined)).toBeNull();
    expect(criteriaToQuery({ owner: 'mine' }, '')).toBeNull();
    expect(criteriaToQuery({ owner: 'mine' }, 'agent-9')).not.toBeNull();
  });

  it('does not emit owner=any (that is just "no owner filter")', () => {
    const q = criteriaToQuery({ owner: 'any' }, 'agent-1')!;
    expect(q.owner).toBeUndefined();
    expect('owner' in q).toBe(false);
  });

  it('emits an empty query object for empty criteria', () => {
    expect(criteriaToQuery({}, 'agent-1')).toEqual({});
    expect(criteriaToQuery({ owner: 'any' }, 'agent-1')).toEqual({});
  });
});

describe('serializeCriteria', () => {
  it('round-trips through normalize and drops junk', () => {
    const s = serializeCriteria({
      stage: 'Hot',
      owner: 'mine',
      // @ts-expect-error — junk key must not survive
      junk: 123,
    });
    expect(s).toEqual({ stage: 'Hot', owner: 'mine' });
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});
