import { describe, it, expect } from 'vitest';
import {
  computeAttribution,
  normalizeSource,
  UNKNOWN_SOURCE,
  type ContactFact,
} from './attribution';

const d = (iso: string) => new Date(iso);

function fact(partial: Partial<ContactFact>): ContactFact {
  return {
    source: null,
    createdAt: d('2026-01-01T00:00:00Z'),
    leadStatus: null,
    ...partial,
  };
}

describe('normalizeSource', () => {
  it('trims whitespace and preserves case', () => {
    expect(normalizeSource('  Zillow ')).toBe('Zillow');
    expect(normalizeSource('zillow')).toBe('zillow');
  });

  it('maps null/empty to the Unknown bucket', () => {
    expect(normalizeSource(null)).toBe(UNKNOWN_SOURCE);
    expect(normalizeSource(undefined)).toBe(UNKNOWN_SOURCE);
    expect(normalizeSource('')).toBe(UNKNOWN_SOURCE);
    expect(normalizeSource('   ')).toBe(UNKNOWN_SOURCE);
  });

  it('does not invent a synonym map — two spellings stay two keys', () => {
    expect(normalizeSource('Zillow')).not.toBe(normalizeSource('zillow'));
  });
});

describe('computeAttribution', () => {
  it('returns empty report for no facts', () => {
    const r = computeAttribution([]);
    expect(r.rows).toEqual([]);
    expect(r.totals.contacts).toBe(0);
    expect(r.totals.winRate).toBeNull();
  });

  it('counts contacts even without a Lead row', () => {
    const r = computeAttribution([fact({ source: 'Referral' })]);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]).toMatchObject({ source: 'Referral', contacts: 1, leads: 0, won: 0 });
    expect(r.rows[0].winRate).toBeNull();
  });

  it('buckets null/empty source into Unknown', () => {
    const r = computeAttribution([
      fact({ source: null, leadStatus: 'active' }),
      fact({ source: '  ', leadStatus: 'new' }),
      fact({ source: 'Website' }),
    ]);
    const unknown = r.rows.find((x) => x.source === UNKNOWN_SOURCE);
    expect(unknown).toBeDefined();
    expect(unknown!.contacts).toBe(2);
    expect(unknown!.leads).toBe(2);
    expect(r.totals.contacts).toBe(3);
  });

  it('counts lead statuses into the named buckets', () => {
    const r = computeAttribution([
      fact({ source: 'Zillow', leadStatus: 'new' }),
      fact({ source: 'Zillow', leadStatus: 'active' }),
      fact({ source: 'Zillow', leadStatus: 'hot' }),
      fact({ source: 'Zillow', leadStatus: 'closed_won' }),
      fact({ source: 'Zillow', leadStatus: 'closed_lost' }),
      fact({ source: 'Zillow', leadStatus: 'cold' }),
    ]);
    const row = r.rows[0];
    expect(row).toMatchObject({
      source: 'Zillow',
      contacts: 6,
      leads: 6,
      active: 2,
      hot: 1,
      won: 1,
      lost: 1,
    });
    // cold is counted in leads but not in a named bucket
    expect(row.winRate).toBeCloseTo(0.5);
  });

  it('winRate excludes in-flight leads from the denominator', () => {
    const r = computeAttribution([
      fact({ source: 'Referral', leadStatus: 'closed_won' }),
      fact({ source: 'Referral', leadStatus: 'active' }),
      fact({ source: 'Referral', leadStatus: 'hot' }),
    ]);
    // won=1, lost=0 → 1.0 (active/hot must NOT dilute it)
    expect(r.rows[0].winRate).toBe(1);
  });

  it('winRate is null when nothing is decided', () => {
    const r = computeAttribution([
      fact({ source: 'Web', leadStatus: 'active' }),
      fact({ source: 'Web', leadStatus: 'new' }),
    ]);
    expect(r.rows[0].winRate).toBeNull();
    expect(r.totals.winRate).toBeNull();
  });

  it('sorts rows by contacts desc then source asc', () => {
    const r = computeAttribution([
      fact({ source: 'B' }),
      fact({ source: 'A' }),
      fact({ source: 'A' }),
      fact({ source: 'C' }),
    ]);
    // A=2 first; B and C both 1 → alphabetical B then C
    expect(r.rows.map((x) => x.source)).toEqual(['A', 'B', 'C']);
    expect(r.rows.map((x) => x.contacts)).toEqual([2, 1, 1]);
  });

  it('totals sum across rows', () => {
    const r = computeAttribution([
      fact({ source: 'A', leadStatus: 'closed_won' }),
      fact({ source: 'B', leadStatus: 'closed_lost' }),
      fact({ source: 'B', leadStatus: 'hot' }),
    ]);
    expect(r.totals).toMatchObject({ contacts: 3, leads: 3, hot: 1, won: 1, lost: 1 });
    expect(r.totals.winRate).toBeCloseTo(0.5);
  });

  it('does not invent a date filter — caller owns time math', () => {
    const r = computeAttribution([
      fact({ source: 'Old', createdAt: d('2020-01-01T00:00:00Z') }),
      fact({ source: 'New', createdAt: d('2026-06-01T00:00:00Z') }),
    ]);
    // Both rows appear — the pure function does no time filtering (caveat 4).
    expect(r.totals.contacts).toBe(2);
  });
});
