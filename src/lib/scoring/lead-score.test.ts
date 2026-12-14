import { describe, it, expect } from 'vitest';
import { computeLeadScore, BAND_LABEL, TREND_LABEL } from './lead-score';

const AS_OF = new Date('2026-12-12T12:00:00.000Z');

function daysFromAsOf(days: number): Date {
  return new Date(AS_OF.getTime() - days * 86_400_000);
}

function futureFromAsOf(days: number): Date {
  return new Date(AS_OF.getTime() + days * 86_400_000);
}

describe('computeLeadScore', () => {
  it('scores a hot, recent, pre-approved buyer near the top of the band', () => {
    const r = computeLeadScore({
      status: 'hot',
      timeline: 'immediate',
      preApproved: true,
      budgetMax: 600_000,
      lastContacted: daysFromAsOf(1),
      nextFollowUp: futureFromAsOf(3),
      updatedAt: daysFromAsOf(1),
      asOf: AS_OF,
    });
    expect(r.score).toBeGreaterThanOrEqual(70);
    expect(r.band).toBe('hot');
    expect(r.trend).toBe('up');
    expect(r.trendDelta).toBe(2);
  });

  it('scores an empty cold lead at the floor', () => {
    const r = computeLeadScore({
      status: 'cold',
      timeline: null,
      preApproved: false,
      budgetMax: null,
      lastContacted: null,
      nextFollowUp: null,
      updatedAt: null,
      asOf: AS_OF,
    });
    expect(r.score).toBe(0);
    expect(r.band).toBe('cold');
    expect(r.trend).toBe('flat');
    expect(r.lastChanged).toBeNull();
  });

  it('clamps to 0 on closed_lost with overdue follow-up', () => {
    const r = computeLeadScore({
      status: 'closed_lost',
      timeline: '12mo+',
      preApproved: false,
      budgetMax: null,
      lastContacted: daysFromAsOf(90),
      nextFollowUp: daysFromAsOf(10),
      updatedAt: daysFromAsOf(10),
      asOf: AS_OF,
    });
    expect(r.score).toBe(0);
    expect(r.trend).toBe('down');
  });

  it('never exceeds 100 even with every signal maxed', () => {
    const r = computeLeadScore({
      status: 'hot',
      timeline: 'immediate',
      preApproved: true,
      budgetMax: 2_000_000,
      lastContacted: daysFromAsOf(0),
      nextFollowUp: futureFromAsOf(1),
      updatedAt: daysFromAsOf(0),
      asOf: AS_OF,
    });
    expect(r.score).toBeLessThanOrEqual(100);
    expect(r.score).toBeGreaterThanOrEqual(70);
  });

  it('marks trend down when follow-up is overdue', () => {
    const r = computeLeadScore({
      status: 'active',
      timeline: '1-3mo',
      preApproved: false,
      lastContacted: daysFromAsOf(10),
      nextFollowUp: daysFromAsOf(5),
      updatedAt: daysFromAsOf(5),
      asOf: AS_OF,
    });
    expect(r.trend).toBe('down');
    expect(r.trendDelta).toBeLessThan(0);
  });

  it('marks trend down when contact is stale (>30d) even without follow-up', () => {
    const r = computeLeadScore({
      status: 'active',
      timeline: '3-6mo',
      preApproved: false,
      lastContacted: daysFromAsOf(45),
      nextFollowUp: null,
      updatedAt: daysFromAsOf(45),
      asOf: AS_OF,
    });
    expect(r.trend).toBe('down');
  });

  it('marks trend up only when contact is fresh and follow-up is not overdue', () => {
    const r = computeLeadScore({
      status: 'new',
      timeline: '1-3mo',
      preApproved: false,
      lastContacted: daysFromAsOf(3),
      nextFollowUp: futureFromAsOf(2),
      updatedAt: daysFromAsOf(3),
      asOf: AS_OF,
    });
    expect(r.trend).toBe('up');
    expect(r.trendDelta).toBe(1);
  });

  it('uses updatedAt as lastChanged when there is no engagement', () => {
    const updated = daysFromAsOf(4);
    const r = computeLeadScore({
      status: 'new',
      timeline: null,
      preApproved: false,
      updatedAt: updated,
      asOf: AS_OF,
    });
    expect(r.lastChanged).toBe(updated.toISOString());
  });

  it('prefers the most recent signal timestamp for lastChanged', () => {
    const contacted = daysFromAsOf(2);
    const updated = daysFromAsOf(1);
    const r = computeLeadScore({
      status: 'active',
      timeline: 'immediate',
      preApproved: true,
      lastContacted: contacted,
      nextFollowUp: futureFromAsOf(5),
      updatedAt: updated,
      asOf: AS_OF,
    });
    expect(r.lastChanged).toBe(updated.toISOString());
  });

  it('exposes a factor breakdown with points summing to the raw score', () => {
    const r = computeLeadScore({
      status: 'hot',
      timeline: 'immediate',
      preApproved: true,
      budgetMax: 300_000,
      lastContacted: daysFromAsOf(2),
      nextFollowUp: futureFromAsOf(4),
      updatedAt: daysFromAsOf(2),
      asOf: AS_OF,
    });
    expect(r.factors.length).toBeGreaterThanOrEqual(5);
    const sum = r.factors.reduce((s, f) => s + f.points, 0);
    expect(Math.max(0, Math.min(100, sum))).toBe(r.score);
  });

  it('does not add a timeline factor when timeline is missing', () => {
    const r = computeLeadScore({
      status: 'new',
      timeline: null,
      preApproved: false,
      asOf: AS_OF,
    });
    expect(r.factors.find((f) => f.key === 'timeline')).toBeUndefined();
  });

  it('penalises overdue follow-up and boosts scheduled follow-up', () => {
    const overdue = computeLeadScore({
      status: 'active',
      preApproved: false,
      lastContacted: daysFromAsOf(15),
      nextFollowUp: daysFromAsOf(3),
      updatedAt: daysFromAsOf(3),
      asOf: AS_OF,
    });
    const scheduled = computeLeadScore({
      status: 'active',
      preApproved: false,
      lastContacted: daysFromAsOf(15),
      nextFollowUp: futureFromAsOf(3),
      updatedAt: daysFromAsOf(15),
      asOf: AS_OF,
    });
    expect(scheduled.score).toBeGreaterThan(overdue.score);
  });

  it('treats same-day contact as fresh (trend up)', () => {
    const r = computeLeadScore({
      status: 'active',
      preApproved: false,
      lastContacted: AS_OF,
      asOf: AS_OF,
    });
    expect(r.trend).toBe('up');
  });

  it('maps bands at the documented cutoffs', () => {
    const hot = computeLeadScore({
      status: 'hot',
      timeline: 'immediate',
      preApproved: true,
      lastContacted: daysFromAsOf(0),
      asOf: AS_OF,
    });
    expect(hot.band).toBe('hot');

    const warm = computeLeadScore({
      status: 'active',
      timeline: '3-6mo',
      preApproved: true,
      lastContacted: daysFromAsOf(10),
      asOf: AS_OF,
    });
    expect(warm.band).toBe('warm');
    expect(warm.score).toBeGreaterThanOrEqual(40);
    expect(warm.score).toBeLessThan(70);
  });

  it('exports display labels for band and trend', () => {
    expect(BAND_LABEL.hot).toBe('Hot');
    expect(TREND_LABEL.down).toBe('Cooling');
    expect(TREND_LABEL.flat).toBe('Steady');
    expect(TREND_LABEL.up).toBe('Rising');
  });
});
