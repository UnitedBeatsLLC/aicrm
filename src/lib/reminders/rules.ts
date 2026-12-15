// A6 — reminder rules pure compute.
//
// A contact "misses" a rule when, as of `asOf`:
//   1. `nextFollowUp` is set and already past (overdue follow-up), OR
//   2. `lastContacted` is older than `rule.days` days (stale contact), OR
//   3. `lastContacted` is null (never contacted).
// Rule scope: `rule.stage` null = any Contact.stage; otherwise exact stage match.
//
// Honesty notes:
// - This is deterministic evaluation of stored follow-up signals (Lead.lastContacted /
//   Lead.nextFollowUp) — it does not read a notification/reminder queue, because the
//   schema has none.
// - Contact↔Lead is a plural relation (`leads`) even though Lead.contactId is unique;
//   use the first lead and document the trap.
// - Segment-scoped rules are deferred (v1 scope is stage + days threshold).

export interface ReminderRuleLike {
  id: string;
  name: string;
  stage: string | null;
  days: number;
}

export interface ReminderContactLike {
  id: string;
  stage?: string | null;
  // ISO strings or Date — both accepted so tests and API payloads work unchanged.
  lastContacted?: Date | string | null;
  nextFollowUp?: Date | string | null;
}

export interface RuleMissResult {
  ruleId: string;
  ruleName: string;
  stage: string | null;
  days: number;
  missedContactIds: string[];
  missedCount: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function toTime(v: Date | string | null | undefined): number | null {
  if (v == null) return null;
  const t = v instanceof Date ? v.getTime() : new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
}

/** Evaluate one contact against one rule. Returns true when the contact missed. */
export function contactMissesRule(
  rule: ReminderRuleLike,
  contact: ReminderContactLike,
  asOf: Date
): boolean {
  if (rule.stage != null && (contact.stage ?? null) !== rule.stage) return false;

  const now = asOf.getTime();
  const next = toTime(contact.nextFollowUp);
  const last = toTime(contact.lastContacted);

  if (next != null && next < now) return true;
  if (last == null) return true;
  return now - last > rule.days * DAY_MS;
}

/** Evaluate every rule against a contact set. Returns one result per rule. */
export function evaluateReminderRules(
  rules: ReminderRuleLike[],
  contacts: ReminderContactLike[],
  asOf: Date = new Date()
): RuleMissResult[] {
  return rules.map((rule) => {
    const missedContactIds = contacts
      .filter((c) => contactMissesRule(rule, c, asOf))
      .map((c) => c.id);
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      stage: rule.stage,
      days: rule.days,
      missedContactIds,
      missedCount: missedContactIds.length,
    };
  });
}

/** Total missed (contact, rule) pairs across all rules. */
export function totalMissed(results: RuleMissResult[]): number {
  return results.reduce((sum, r) => sum + r.missedCount, 0);
}
