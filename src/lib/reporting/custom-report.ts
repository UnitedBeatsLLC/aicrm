/**
 * R6 custom report builder — "answer a question we didn't anticipate".
 *
 * WHY THIS DEFINITION (same discipline as `operational.ts` and
 * `attribution.ts`): every dimension and metric here maps to a real schema
 * column. We never invent a grouping the data cannot support.
 *
 * Dimensions (Contact-side, always joinable):
 *   - `source`      → `Contact.source` (free-text, normalized like attribution)
 *   - `stage`       → `Contact.stage`
 *   - `agent`       → `Contact.agentId` (null = unassigned)
 *   - `leadStatus`  → `Lead.status` via the `leads` relation (null = no lead)
 *
 * Metrics (per group):
 *   - `contacts`    → row count
 *   - `leads`       → rows where a Lead exists
 *   - `hot`         → `Lead.status === 'hot'`
 *   - `won`         → `Lead.status === 'closed_won'`
 *   - `lost`        → `Lead.status === 'closed_lost'`
 *   - `winRate`     → won / (won + lost), null when denominator is 0
 *
 * Honesty caveats:
 * 1. `source` is free-text — spellings are not merged (same as attribution).
 * 2. A contact "is a lead" only when a `Lead` row exists (`isLead` is derived,
 *    never a column).
 * 3. Date range filters on `Contact.createdAt` only. The schema has no
 *    `closedAt` — we do not invent one.
 * 4. `agent` groups by `Contact.agentId`. `managerAgentId` is a different
 *    relation and is NOT folded in.
 * 5. This is a pure compute. The caller owns date filtering and DB access.
 */

import { normalizeSource, UNKNOWN_SOURCE } from './attribution';

export type ReportDimension = 'source' | 'stage' | 'agent' | 'leadStatus';
export type ReportMetric =
  | 'contacts'
  | 'leads'
  | 'hot'
  | 'won'
  | 'lost'
  | 'winRate';

export const REPORT_DIMENSIONS: ReportDimension[] = [
  'source',
  'stage',
  'agent',
  'leadStatus',
];

export const REPORT_METRICS: ReportMetric[] = [
  'contacts',
  'leads',
  'hot',
  'won',
  'lost',
  'winRate',
];

/** One input row — a Contact with its optional Lead status. */
export interface ReportFact {
  source: string | null;
  stage: string;
  agentId: string | null;
  leadStatus: string | null;
  createdAt: Date;
}

export interface ReportGroup {
  /** Dimension bucket key. */
  key: string;
  /** Agent display name when dimension === 'agent'; null otherwise. */
  label: string | null;
  contacts: number;
  leads: number;
  hot: number;
  won: number;
  lost: number;
  /** won / (won + lost), or null when that denominator is 0. */
  winRate: number | null;
}

export interface CustomReport {
  dimension: ReportDimension;
  metric: ReportMetric;
  /** Groups sorted by the chosen metric desc, then key asc. */
  groups: ReportGroup[];
  totals: Omit<ReportGroup, 'key' | 'label'>;
}

const AGENT_NULL = '(unassigned)';
const LEAD_NULL = '(no lead)';
const UNKNOWN_STAGE = '(no stage)';

/**
 * Bucket key for a fact under the given dimension.
 * Normalization matches `attribution.normalizeSource` for source.
 */
export function groupKey(fact: ReportFact, dimension: ReportDimension): string {
  switch (dimension) {
    case 'source':
      return normalizeSource(fact.source);
    case 'stage':
      return fact.stage.trim().length > 0 ? fact.stage.trim() : UNKNOWN_STAGE;
    case 'agent':
      return fact.agentId ?? AGENT_NULL;
    case 'leadStatus':
      return fact.leadStatus ?? LEAD_NULL;
  }
}

function emptyGroup(key: string): ReportGroup {
  return {
    key,
    label: null,
    contacts: 0,
    leads: 0,
    hot: 0,
    won: 0,
    lost: 0,
    winRate: null,
  };
}

function finalizeGroup(g: ReportGroup): ReportGroup {
  const decided = g.won + g.lost;
  return { ...g, winRate: decided > 0 ? g.won / decided : null };
}

/**
 * Build a custom report from contact facts.
 *
 * `facts` must already be date-filtered by the caller (caveat 3/5).
 * `agentNames` is an optional map of agentId → display name for the `agent`
 * dimension's `label` field; the group `key` is always the raw id.
 */
export function computeCustomReport(
  facts: ReportFact[],
  dimension: ReportDimension,
  metric: ReportMetric,
  agentNames?: Map<string, string>
): CustomReport {
  const byKey = new Map<string, ReportGroup>();

  for (const fact of facts) {
    const key = groupKey(fact, dimension);
    let g = byKey.get(key);
    if (!g) {
      g = emptyGroup(key);
      if (dimension === 'agent') {
        g.label = fact.agentId ? (agentNames?.get(fact.agentId) ?? null) : AGENT_NULL;
      }
      byKey.set(key, g);
    }

    g.contacts += 1;
    if (fact.leadStatus == null) continue;

    g.leads += 1;
    switch (fact.leadStatus) {
      case 'closed_won':
        g.won += 1;
        break;
      case 'closed_lost':
        g.lost += 1;
        break;
      case 'hot':
        g.hot += 1;
        break;
      default:
        break;
    }
  }

  const groups = [...byKey.values()]
    .map(finalizeGroup)
    .sort((a, b) => {
      const av = metricValue(a, metric);
      const bv = metricValue(b, metric);
      // winRate nulls sort last within the same bucket
      if (av === null && bv === null) return a.key.localeCompare(b.key);
      if (av === null) return 1;
      if (bv === null) return -1;
      return bv - av || a.key.localeCompare(b.key);
    });

  const totals: Omit<ReportGroup, 'key' | 'label'> = {
    contacts: 0,
    leads: 0,
    hot: 0,
    won: 0,
    lost: 0,
    winRate: null,
  };
  for (const g of groups) {
    totals.contacts += g.contacts;
    totals.leads += g.leads;
    totals.hot += g.hot;
    totals.won += g.won;
    totals.lost += g.lost;
  }
  const decided = totals.won + totals.lost;
  totals.winRate = decided > 0 ? totals.won / decided : null;

  return { dimension, metric, groups, totals };
}

/** Numeric value of a metric on a group, for sorting and charting. */
export function metricValue(
  g: ReportGroup | Omit<ReportGroup, 'key' | 'label'>,
  metric: ReportMetric
): number | null {
  switch (metric) {
    case 'contacts':
      return g.contacts;
    case 'leads':
      return g.leads;
    case 'hot':
      return g.hot;
    case 'won':
      return g.won;
    case 'lost':
      return g.lost;
    case 'winRate':
      return g.winRate;
  }
}

/** Human-readable metric label for the UI. */
export function metricLabel(metric: ReportMetric): string {
  switch (metric) {
    case 'contacts':
      return 'Contacts';
    case 'leads':
      return 'Leads';
    case 'hot':
      return 'Hot leads';
    case 'won':
      return 'Closed won';
    case 'lost':
      return 'Closed lost';
    case 'winRate':
      return 'Win rate';
  }
}

export { UNKNOWN_SOURCE };
