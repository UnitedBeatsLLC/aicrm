import { describe, it, expect } from 'vitest';
import {
  computeCustomReport,
  groupKey,
  metricValue,
  metricLabel,
  REPORT_DIMENSIONS,
  REPORT_METRICS,
  type ReportFact,
  type ReportDimension,
} from './custom-report';

const d = (iso: string) => new Date(iso);

function fact(partial: Partial<ReportFact>): ReportFact {
  return {
    source: null,
    stage: 'New Lead',
    agentId: null,
    leadStatus: null,
    createdAt: d('2026-01-01T00:00:00Z'),
    ...partial,
  };
}

describe('groupKey', () => {
  it('normalizes source like attribution', () => {
    expect(groupKey(fact({ source: '  Zillow ' }), 'source')).toBe('Zillow');
    expect(groupKey(fact({ source: null }), 'source')).toBe('Unknown');
  });

  it('trims stage and maps empty to (no stage)', () => {
    expect(groupKey(fact({ stage: '  Hot ' }), 'stage')).toBe('Hot');
    expect(groupKey(fact({ stage: '   ' }), 'stage')).toBe('(no stage)');
  });

  it('maps null agentId to (unassigned)', () => {
    expect(groupKey(fact({ agentId: null }), 'agent')).toBe('(unassigned)');
    expect(groupKey(fact({ agentId: 'a1' }), 'agent')).toBe('a1');
  });

  it('maps null leadStatus to (no lead)', () => {
    expect(groupKey(fact({ leadStatus: null }), 'leadStatus')).toBe('(no lead)');
    expect(groupKey(fact({ leadStatus: 'hot' }), 'leadStatus')).toBe('hot');
  });
});

describe('computeCustomReport', () => {
  it('returns empty report for no facts', () => {
    const r = computeCustomReport([], 'source', 'contacts');
    expect(r.groups).toEqual([]);
    expect(r.totals.contacts).toBe(0);
    expect(r.totals.winRate).toBeNull();
  });

  it('groups by source and counts contacts', () => {
    const r = computeCustomReport(
      [
        fact({ source: 'A' }),
        fact({ source: 'A' }),
        fact({ source: 'B' }),
        fact({ source: null }),
      ],
      'source',
      'contacts'
    );
    expect(r.groups).toHaveLength(3);
    expect(r.groups[0]).toMatchObject({ key: 'A', contacts: 2 });
    expect(r.totals.contacts).toBe(4);
  });

  it('groups by leadStatus', () => {
    const r = computeCustomReport(
      [
        fact({ leadStatus: 'hot' }),
        fact({ leadStatus: 'hot' }),
        fact({ leadStatus: 'closed_won' }),
        fact({ leadStatus: null }),
      ],
      'leadStatus',
      'contacts'
    );
    const keys = r.groups.map((g) => g.key);
    expect(keys).toContain('hot');
    expect(keys).toContain('closed_won');
    expect(keys).toContain('(no lead)');
  });

  it('groups by agent and attaches labels from the name map', () => {
    const names = new Map([
      ['a1', 'Alice'],
      ['a2', 'Bob'],
    ]);
    const r = computeCustomReport(
      [fact({ agentId: 'a1' }), fact({ agentId: 'a2' }), fact({ agentId: null })],
      'agent',
      'contacts',
      names
    );
    const alice = r.groups.find((g) => g.key === 'a1');
    const unassigned = r.groups.find((g) => g.key === '(unassigned)');
    expect(alice?.label).toBe('Alice');
    expect(unassigned?.label).toBe('(unassigned)');
  });

  it('computes winRate per group, excluding in-flight leads', () => {
    const r = computeCustomReport(
      [
        fact({ source: 'A', leadStatus: 'closed_won' }),
        fact({ source: 'A', leadStatus: 'closed_lost' }),
        fact({ source: 'A', leadStatus: 'hot' }),
        fact({ source: 'B', leadStatus: 'active' }),
      ],
      'source',
      'winRate'
    );
    const a = r.groups.find((g) => g.key === 'A');
    const b = r.groups.find((g) => g.key === 'B');
    expect(a?.winRate).toBeCloseTo(0.5);
    expect(b?.winRate).toBeNull();
  });

  it('sorts by the chosen metric desc, nulls last', () => {
    const r = computeCustomReport(
      [
        fact({ source: 'Low', leadStatus: 'active' }),
        fact({ source: 'High', leadStatus: 'closed_won' }),
        fact({ source: 'High', leadStatus: 'closed_won' }),
        fact({ source: 'None', leadStatus: 'new' }),
      ],
      'source',
      'won'
    );
    // High=2 won, Low=0 won, None=0 won → High first; Low before None (alpha)
    expect(r.groups.map((g) => g.key)).toEqual(['High', 'Low', 'None']);
  });

  it('winRate sort places nulls last', () => {
    const r = computeCustomReport(
      [
        fact({ source: 'Decided', leadStatus: 'closed_won' }),
        fact({ source: 'Open', leadStatus: 'active' }),
      ],
      'source',
      'winRate'
    );
    expect(r.groups[0].key).toBe('Decided');
    expect(r.groups[1].key).toBe('Open');
  });

  it('totals sum across groups', () => {
    const r = computeCustomReport(
      [
        fact({ source: 'A', leadStatus: 'closed_won' }),
        fact({ source: 'B', leadStatus: 'closed_lost' }),
        fact({ source: 'B' }),
      ],
      'source',
      'contacts'
    );
    expect(r.totals).toMatchObject({ contacts: 3, leads: 2, won: 1, lost: 1 });
    expect(r.totals.winRate).toBeCloseTo(0.5);
  });

  it('does not invent a date filter — caller owns time math', () => {
    const r = computeCustomReport(
      [
        fact({ source: 'Old', createdAt: d('2020-01-01T00:00:00Z') }),
        fact({ source: 'New', createdAt: d('2026-06-01T00:00:00Z') }),
      ],
      'source',
      'contacts'
    );
    expect(r.totals.contacts).toBe(2);
  });

  it('every dimension produces a valid report shape', () => {
    for (const dim of REPORT_DIMENSIONS) {
      const r = computeCustomReport(
        [fact({ source: 'X', stage: 'Hot', agentId: 'a1', leadStatus: 'hot' })],
        dim,
        'contacts'
      );
      expect(r.dimension).toBe(dim);
      expect(r.groups.length).toBeGreaterThan(0);
      expect(r.totals.contacts).toBe(1);
    }
  });
});

describe('metricValue / metricLabel', () => {
  it('returns the right field for each metric', () => {
    const g = {
      key: 'x',
      label: null,
      contacts: 5,
      leads: 3,
      hot: 2,
      won: 1,
      lost: 1,
      winRate: 0.5,
    };
    expect(metricValue(g, 'contacts')).toBe(5);
    expect(metricValue(g, 'leads')).toBe(3);
    expect(metricValue(g, 'hot')).toBe(2);
    expect(metricValue(g, 'won')).toBe(1);
    expect(metricValue(g, 'lost')).toBe(1);
    expect(metricValue(g, 'winRate')).toBe(0.5);
  });

  it('every metric has a label', () => {
    for (const m of REPORT_METRICS) {
      expect(metricLabel(m).length).toBeGreaterThan(0);
    }
  });
});
