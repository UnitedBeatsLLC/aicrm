import { describe, it, expect } from 'vitest';
import {
  contactMissesRule,
  evaluateReminderRules,
  totalMissed,
  type ReminderRuleLike,
  type ReminderContactLike,
} from './rules';

const AS_OF = new Date('2026-12-15T12:00:00Z');

const rule = (over: Partial<ReminderRuleLike> = {}): ReminderRuleLike => ({
  id: 'r1',
  name: 'Hot follow-up',
  stage: null,
  days: 3,
  ...over,
});

const contact = (over: Partial<ReminderContactLike> = {}): ReminderContactLike => ({
  id: 'c1',
  stage: 'Hot',
  lastContacted: '2026-12-14T12:00:00Z',
  nextFollowUp: null,
  ...over,
});

describe('contactMissesRule', () => {
  it('misses when nextFollowUp is overdue', () => {
    const c = contact({ nextFollowUp: '2026-12-14T12:00:00Z', lastContacted: '2026-12-15T11:00:00Z' });
    expect(contactMissesRule(rule(), c, AS_OF)).toBe(true);
  });

  it('does not miss when nextFollowUp is still in the future', () => {
    const c = contact({ nextFollowUp: '2026-12-16T12:00:00Z', lastContacted: '2026-12-15T11:00:00Z' });
    expect(contactMissesRule(rule(), c, AS_OF)).toBe(false);
  });

  it('misses when lastContacted is older than the threshold', () => {
    const c = contact({ lastContacted: '2026-12-10T12:00:00Z' });
    expect(contactMissesRule(rule({ days: 3 }), c, AS_OF)).toBe(true);
  });

  it('does not miss when lastContacted is within the threshold', () => {
    const c = contact({ lastContacted: '2026-12-13T13:00:00Z' });
    expect(contactMissesRule(rule({ days: 3 }), c, AS_OF)).toBe(false);
  });

  it('misses when the contact was never contacted', () => {
    const c = contact({ lastContacted: null, nextFollowUp: null });
    expect(contactMissesRule(rule(), c, AS_OF)).toBe(true);
  });

  it('skips contacts outside the rule stage', () => {
    const c = contact({ stage: 'New Lead', lastContacted: null });
    expect(contactMissesRule(rule({ stage: 'Hot' }), c, AS_OF)).toBe(false);
  });

  it('matches contacts in the rule stage', () => {
    const c = contact({ stage: 'Hot', lastContacted: null });
    expect(contactMissesRule(rule({ stage: 'Hot' }), c, AS_OF)).toBe(true);
  });

  it('a null rule stage matches any stage', () => {
    const c = contact({ stage: 'Nurturing', lastContacted: null });
    expect(contactMissesRule(rule({ stage: null }), c, AS_OF)).toBe(true);
  });
});

describe('evaluateReminderRules', () => {
  it('returns one result per rule with missed ids', () => {
    const rules = [
      rule({ id: 'r1', stage: null, days: 3 }),
      rule({ id: 'r2', name: 'Never contacted', stage: 'Hot', days: 30 }),
    ];
    const contacts = [
      contact({ id: 'c1', stage: 'Hot', lastContacted: '2026-11-01T12:00:00Z' }), // stale vs both (44 days)
      contact({ id: 'c2', stage: 'Hot', lastContacted: '2026-12-15T11:00:00Z' }), // fresh
      contact({ id: 'c3', stage: 'Nurturing', lastContacted: null }), // never contacted
    ];

    const results = evaluateReminderRules(rules, contacts, AS_OF);

    expect(results).toHaveLength(2);
    const r1 = results.find((r) => r.ruleId === 'r1')!;
    const r2 = results.find((r) => r.ruleId === 'r2')!;
    expect(r1.missedContactIds.sort()).toEqual(['c1', 'c3']);
    expect(r2.missedContactIds).toEqual(['c1']);
    expect(r1.missedCount).toBe(2);
    expect(totalMissed(results)).toBe(3);
  });

  it('handles an empty rules list', () => {
    expect(evaluateReminderRules([], [contact()], AS_OF)).toEqual([]);
    expect(totalMissed([])).toBe(0);
  });

  it('handles an empty contact set', () => {
    const results = evaluateReminderRules([rule()], [], AS_OF);
    expect(results[0].missedCount).toBe(0);
  });
});
