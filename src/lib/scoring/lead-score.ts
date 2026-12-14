/**
 * C10 lead score + trend (contacts list column).
 *
 * WHY THIS DEFINITION (same discipline as `automation-share.ts` and
 * `reporting/operational.ts`): the score is derived from fields the product
 * actually writes on `Lead` plus the lead's own contact cadence. No invented
 * ownership, no engagement counts from models that lack an author column.
 *
 * Two honesty caveats:
 *
 * 1. `Lead` has no `scoreChangedAt`. `lastChanged` below is the most recent
 *    *signal timestamp* that moved the score (today: `lastContacted`, else
 *    `nextFollowUp`, else `updatedAt`). It is a proxy, and UI copy says so.
 * 2. `trend` is engagement *momentum* ("who needs attention now" — the spec's
 *    own framing), not a stored score-history delta. Fresh contact + healthy
 *    follow-up = up; overdue follow-up or stale contact = down; else flat.
 *    We do not invent a history table the schema does not have.
 *
 * Score bands (0-100): hot >= 70, warm >= 40, cold below.
 */

export type LeadStatus =
  | 'new'
  | 'active'
  | 'hot'
  | 'cold'
  | 'closed_won'
  | 'closed_lost'
  | string;

export type LeadTimeline =
  | 'immediate'
  | '1-3mo'
  | '3-6mo'
  | '6-12mo'
  | '12mo+'
  | string;

export interface LeadScoreInput {
  status: LeadStatus;
  timeline?: LeadTimeline | null;
  preApproved: boolean;
  budgetMax?: number | null;
  lastContacted?: Date | string | null;
  nextFollowUp?: Date | string | null;
  /** Lead.updatedAt — fallback "last changed" proxy when no engagement exists. */
  updatedAt?: Date | string | null;
  /** Evaluation time; defaults to now. Injected in tests. */
  asOf?: Date | string;
}

export interface ScoreFactor {
  key: string;
  label: string;
  points: number;
  detail: string;
}

export type ScoreBand = 'hot' | 'warm' | 'cold';
export type ScoreTrend = 'up' | 'down' | 'flat';

export interface LeadScoreResult {
  score: number;
  band: ScoreBand;
  trend: ScoreTrend;
  /** Signed momentum strength (-2..+2). 0 when flat. */
  trendDelta: number;
  /** ISO timestamp of the signal that last moved the score (proxy — see caveat 1). */
  lastChanged: string | null;
  factors: ScoreFactor[];
}

function toDate(value: Date | string | null | undefined): Date | null {
  if (value == null) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / 86_400_000;
}

function bandFor(score: number): ScoreBand {
  if (score >= 70) return 'hot';
  if (score >= 40) return 'warm';
  return 'cold';
}

/**
 * Pure compute: Lead signals -> 0-100 score with factor breakdown and trend.
 * Deterministic for a fixed `asOf`. Never reads the database.
 */
export function computeLeadScore(input: LeadScoreInput): LeadScoreResult {
  const asOf = toDate(input.asOf) ?? new Date();
  const lastContacted = toDate(input.lastContacted);
  const nextFollowUp = toDate(input.nextFollowUp);
  const updatedAt = toDate(input.updatedAt);

  const factors: ScoreFactor[] = [];

  // --- status (max +30) ---
  const statusPoints: Record<string, number> = {
    hot: 30,
    active: 15,
    new: 10,
    cold: 0,
    closed_won: 25,
    closed_lost: -10,
  };
  const sp = statusPoints[input.status] ?? 5;
  factors.push({
    key: 'status',
    label: 'Pipeline status',
    points: sp,
    detail: `status = ${input.status}`,
  });

  // --- timeline (max +25) ---
  const timelinePoints: Record<string, number> = {
    immediate: 25,
    '1-3mo': 18,
    '3-6mo': 10,
    '6-12mo': 5,
    '12mo+': 0,
  };
  const tl = input.timeline ? timelinePoints[input.timeline] ?? 0 : 0;
  if (input.timeline) {
    factors.push({
      key: 'timeline',
      label: 'Buying timeline',
      points: tl,
      detail: `timeline = ${input.timeline}`,
    });
  }

  // --- pre-approval (+15) ---
  if (input.preApproved) {
    factors.push({
      key: 'preApproved',
      label: 'Pre-approved',
      points: 15,
      detail: 'financing pre-approved',
    });
  }

  // --- budget signal (max +10) ---
  if (input.budgetMax != null && input.budgetMax > 0) {
    const budgetPoints = input.budgetMax >= 500_000 ? 10 : input.budgetMax >= 250_000 ? 7 : 5;
    factors.push({
      key: 'budget',
      label: 'Budget signal',
      points: budgetPoints,
      detail: `budgetMax = ${Math.round(input.budgetMax)}`,
    });
  }

  // --- contact recency (max +15) ---
  if (lastContacted) {
    const ageDays = daysBetween(lastContacted, asOf);
    const recencyPoints = ageDays <= 7 ? 15 : ageDays <= 30 ? 8 : ageDays <= 90 ? 3 : 0;
    factors.push({
      key: 'recency',
      label: 'Recent contact',
      points: recencyPoints,
      detail: `last contacted ${Math.max(0, Math.floor(ageDays))}d ago`,
    });
  }

  // --- follow-up health (±10) ---
  if (nextFollowUp) {
    const until = daysBetween(asOf, nextFollowUp);
    if (until < 0) {
      factors.push({
        key: 'followUp',
        label: 'Follow-up overdue',
        points: -10,
        detail: `follow-up was ${Math.floor(-until)}d ago`,
      });
    } else {
      factors.push({
        key: 'followUp',
        label: 'Follow-up scheduled',
        points: 5,
        detail: `follow-up in ${Math.floor(until)}d`,
      });
    }
  }

  const raw = factors.reduce((sum, f) => sum + f.points, 0);
  const score = Math.max(0, Math.min(100, raw));

  // --- trend: engagement momentum (see caveat 2) ---
  let trend: ScoreTrend = 'flat';
  let trendDelta = 0;
  const contactAge = lastContacted ? daysBetween(lastContacted, asOf) : null;
  const followUntil = nextFollowUp ? daysBetween(asOf, nextFollowUp) : null;
  const overdue = followUntil != null && followUntil < 0;

  if (overdue || (contactAge != null && contactAge > 30)) {
    trend = 'down';
    trendDelta = overdue && (contactAge == null || contactAge > 7) ? -2 : -1;
  } else if (contactAge != null && contactAge <= 7 && !overdue) {
    trend = 'up';
    trendDelta = contactAge <= 2 ? 2 : 1;
  }

  // --- lastChanged: most recent score-moving signal (proxy — see caveat 1) ---
  // Only past/present timestamps count: a *future* nextFollowUp is a plan, not a change.
  const changeCandidates = [lastContacted, nextFollowUp, updatedAt].filter(
    (d): d is Date => d != null && d.getTime() <= asOf.getTime()
  );
  const lastChanged =
    changeCandidates.length > 0
      ? new Date(Math.max(...changeCandidates.map((d) => d.getTime()))).toISOString()
      : null;

  return {
    score,
    band: bandFor(score),
    trend,
    trendDelta,
    lastChanged,
    factors,
  };
}

/** Score band labels for UI chips. */
export const BAND_LABEL: Record<ScoreBand, string> = {
  hot: 'Hot',
  warm: 'Warm',
  cold: 'Cold',
};

/** Trend glyphs for the contacts-list direction indicator. */
export const TREND_LABEL: Record<ScoreTrend, string> = {
  up: 'Rising',
  down: 'Cooling',
  flat: 'Steady',
};
