/**
 * R3 attribution / source reporting — "what marketing actually works".
 *
 * WHY THIS DEFINITION (same discipline as `operational.ts`): every number here
 * is derived from `Contact.source` + `Lead.status`, the only schema columns that
 * record where a contact came from and whether they converted. `source` is
 * OPTIONAL (`Contact.source String?`) — unattributed contacts land in a
 * `"Unknown"` bucket rather than being dropped, because silently losing rows
 * would make the report lie about volume.
 *
 * Honesty caveats that must not be papered over:
 *
 * 1. `source` is free-text, not an enum. Two spellings of the same origin
 *    ("zillow" / "Zillow") are two rows. We normalize only case-trim; we do
 *    NOT invent a synonym map the schema does not carry.
 * 2. A contact "is a lead" only when a `Lead` row exists (the `leads` relation
 *    — `isLead` is derived, never a column). A contact with no Lead row is a
 *    contact-only record and counts in `contacts` but not `leads`.
 * 3. `winRate` = won / (won + lost). In-flight leads (new / active / hot /
 *    cold) are NOT in the denominator — counting them would make the rate
 *    look worse the more pipeline you have. Null when won+lost is 0.
 * 4. Date range filters on `Contact.createdAt` (when the contact entered the
 *    system), not on Lead creation or close date. We do not invent a
 *    `closedAt` the schema does not have.
 */

export type LeadStatus =
  | 'new'
  | 'active'
  | 'hot'
  | 'cold'
  | 'closed_won'
  | 'closed_lost'
  | string;

/** Raw row the report is computed from — one per contact. */
export interface ContactFact {
  /** `Contact.source`, free-text. Null/empty = unattributed. */
  source: string | null;
  /** `Contact.createdAt` — the date-range filter key. */
  createdAt: Date;
  /**
   * Status of the contact's `Lead` row, or null when no Lead exists.
   * A contact is "a lead" only when this is non-null (see caveat 2).
   */
  leadStatus: LeadStatus | null;
}

export interface SourceRow {
  /** Bucket key. `"Unknown"` for null/empty source (see caveat 1). */
  source: string;
  /** All contacts with this source inside the date range. */
  contacts: number;
  /** Contacts that have a Lead row. */
  leads: number;
  /** Lead.status in (new, active). In-flight pipeline. */
  active: number;
  /** Lead.status === 'hot'. */
  hot: number;
  /** Lead.status === 'closed_won'. */
  won: number;
  /** Lead.status === 'closed_lost'. */
  lost: number;
  /**
   * won / (won + lost), or null when that denominator is 0.
   * In-flight leads are excluded (see caveat 3).
   */
  winRate: number | null;
}

export interface AttributionReport {
  /** One row per source bucket, sorted by contacts desc then source asc. */
  rows: SourceRow[];
  /** Sum across all rows. `winRate` uses the same won/(won+lost) rule. */
  totals: Omit<SourceRow, 'source'>;
}

export const UNKNOWN_SOURCE = 'Unknown';

/**
 * Normalize a free-text source into a bucket key.
 * Case + whitespace trim only — never invent a synonym map (caveat 1).
 */
export function normalizeSource(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  return trimmed.length > 0 ? trimmed : UNKNOWN_SOURCE;
}

function emptyRow(source: string): SourceRow {
  return {
    source,
    contacts: 0,
    leads: 0,
    active: 0,
    hot: 0,
    won: 0,
    lost: 0,
    winRate: null,
  };
}

function finalizeRow(row: SourceRow): SourceRow {
  const decided = row.won + row.lost;
  return { ...row, winRate: decided > 0 ? row.won / decided : null };
}

/**
 * Build the attribution report from contact facts.
 *
 * `facts` must already be date-filtered by the caller if a range is wanted —
 * this function is pure and does no time math (caveat 4).
 */
export function computeAttribution(facts: ContactFact[]): AttributionReport {
  const bySource = new Map<string, SourceRow>();

  for (const fact of facts) {
    const key = normalizeSource(fact.source);
    let row = bySource.get(key);
    if (!row) {
      row = emptyRow(key);
      bySource.set(key, row);
    }

    row.contacts += 1;
    if (fact.leadStatus == null) continue;

    row.leads += 1;
    switch (fact.leadStatus) {
      case 'closed_won':
        row.won += 1;
        break;
      case 'closed_lost':
        row.lost += 1;
        break;
      case 'hot':
        row.hot += 1;
        break;
      case 'new':
      case 'active':
        row.active += 1;
        break;
      default:
        // cold or any future status — counted in leads but not in a named
        // bucket. Never silently drop it.
        break;
    }
  }

  const rows = [...bySource.values()]
    .map(finalizeRow)
    .sort((a, b) => b.contacts - a.contacts || a.source.localeCompare(b.source));

  const totals: Omit<SourceRow, 'source'> = {
    contacts: 0,
    leads: 0,
    active: 0,
    hot: 0,
    won: 0,
    lost: 0,
    winRate: null,
  };
  for (const r of rows) {
    totals.contacts += r.contacts;
    totals.leads += r.leads;
    totals.active += r.active;
    totals.hot += r.hot;
    totals.won += r.won;
    totals.lost += r.lost;
  }
  const decided = totals.won + totals.lost;
  totals.winRate = decided > 0 ? totals.won / decided : null;

  return { rows, totals };
}
