/**
 * BoomTown-style operational reporting (R4 agent accountability, R5 follow-up
 * compliance).
 *
 * WHY THIS DEFINITION (same discipline as `automation-share.ts`): every number
 * here is derived from `Task` rows only. `Task` is the only model with an
 * `agentId`, so it is the only place the schema records *who owns work*.
 * `Activity` and `Communication` are contact-scoped with no author column —
 * folding them in would invent an ownership split the schema does not record.
 *
 * Two honesty caveats that must not be papered over:
 *
 * 1. `Task` has no `completedAt`. When a row is `completed`, its `updatedAt`
 *    stands in for completion time. On-time vs late below is therefore
 *    approximate at the boundary (edit a completed task and the proxy moves).
 *    Point-in-time counts (open / overdue / dueToday) do NOT use this proxy —
 *    they are exact.
 * 2. `overdue` means the due *calendar day* is before asOf's UTC day AND status
 *    is actionable (`pending` or `in_progress`). A task due 01:00 today is
 *    `dueToday` at noon, not overdue — the day has not rolled yet. Cancelled
 *    work is never overdue. Tasks without a `dueDate` are never overdue (the
 *    schema makes the due date optional; we do not invent a default).
 */

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled' | string;

export interface TaskFact {
  agentId: string;
  status: TaskStatus;
  /** Task.type: call | email | meeting | showing | follow_up | other. */
  type: string;
  dueDate: Date | null;
  /** Completion proxy when status === 'completed' (see caveat 1 above). */
  updatedAt: Date;
}

export interface AgentDisplay {
  agentId: string;
  name: string | null;
  email: string | null;
}

export interface AgentRow {
  agentId: string;
  name: string | null;
  email: string | null;
  pending: number;
  inProgress: number;
  open: number;
  completed: number;
  cancelled: number;
  /** Actionable and dueDate is on a UTC calendar day before asOf's. */
  overdue: number;
  /** Actionable and dueDate is on the same UTC calendar day as asOf. */
  dueToday: number;
  /** Actionable and dueDate is on a UTC calendar day after today, within 7d of asOf. */
  dueThisWeek: number;
  /**
   * completed / (completed + open), or null when that denominator is 0.
   * Cancelled rows are excluded — they are not work that failed to finish.
   */
  completionRate: number | null;
}

export interface FollowUpTypeRow {
  type: string;
  actionable: number;
  overdue: number;
  dueToday: number;
  dueThisWeek: number;
  completed: number;
}

export interface FollowUpCompliance {
  /** Actionable tasks with a dueDate — the only ones that can be late. */
  withDueDate: number;
  overdue: number;
  /** overdue / withDueDate, or null when withDueDate is 0. */
  overdueRate: number | null;
  dueToday: number;
  dueThisWeek: number;
  /** Overdue aging buckets, exact days past due at asOf. */
  aging: {
    d0_2: number;
    d3_7: number;
    d8_14: number;
    d15plus: number;
  };
  /**
   * Timeliness of completions that had a dueDate (updatedAt stands in for
   * completedAt — caveat 1). Windowed by `since`.
   */
  completedWithDue: number;
  onTime: number;
  late: number;
  /** onTime / completedWithDue, or null when that denominator is 0. */
  onTimeRate: number | null;
  byType: FollowUpTypeRow[];
}

export interface OperationalReportInput {
  tasks: TaskFact[];
  agents: AgentDisplay[];
  /** Clock for "now"; injectable so tests are deterministic. */
  asOf: Date;
  /** Completion-timeliness window start. Point-in-time counts ignore it. */
  since: Date;
}

export interface OperationalReport {
  asOf: string;
  since: string;
  agents: AgentRow[];
  totals: {
    pending: number;
    inProgress: number;
    open: number;
    completed: number;
    cancelled: number;
    overdue: number;
    dueToday: number;
    dueThisWeek: number;
    completionRate: number | null;
  };
  followUp: FollowUpCompliance;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function isActionable(status: TaskStatus): boolean {
  return status === 'pending' || status === 'in_progress';
}

function startOfUtcDay(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function roundRate(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return numerator / denominator;
}

function emptyTypeRow(type: string): FollowUpTypeRow {
  return {
    type,
    actionable: 0,
    overdue: 0,
    dueToday: 0,
    dueThisWeek: 0,
    completed: 0,
  };
}

/**
 * Pure computation over Task facts. The caller supplies the agent display rows
 * (already tenant/brokerage-scoped) so this function never touches Prisma.
 */
export function computeOperationalReport(input: OperationalReportInput): OperationalReport {
  const asOf = input.asOf;
  const since = input.since;
  const asOfMs = asOf.getTime();
  const dayStart = startOfUtcDay(asOf);
  const dayEnd = dayStart + DAY_MS;
  const weekEnd = asOfMs + 7 * DAY_MS;

  const byAgent = new Map<string, AgentRow>();
  for (const a of input.agents) {
    byAgent.set(a.agentId, {
      agentId: a.agentId,
      name: a.name,
      email: a.email,
      pending: 0,
      inProgress: 0,
      open: 0,
      completed: 0,
      cancelled: 0,
      overdue: 0,
      dueToday: 0,
      dueThisWeek: 0,
      completionRate: null,
    });
  }

  const typeMap = new Map<string, FollowUpTypeRow>();
  let pending = 0;
  let inProgress = 0;
  let open = 0;
  let completed = 0;
  let cancelled = 0;
  let overdue = 0;
  let dueToday = 0;
  let dueThisWeek = 0;
  let withDueDate = 0;
  let completedWithDue = 0;
  let onTime = 0;
  let late = 0;
  const aging = { d0_2: 0, d3_7: 0, d8_14: 0, d15plus: 0 };

  for (const t of input.tasks) {
    let row = byAgent.get(t.agentId);
    if (!row) {
      // A task whose agent is outside the supplied display list still counts in
      // the brokerage totals — the query filters by brokerage, the display list
      // is just names. Surface the row rather than dropping the work.
      row = {
        agentId: t.agentId,
        name: null,
        email: null,
        pending: 0,
        inProgress: 0,
        open: 0,
        completed: 0,
        cancelled: 0,
        overdue: 0,
        dueToday: 0,
        dueThisWeek: 0,
        completionRate: null,
      };
      byAgent.set(t.agentId, row);
    }
    let typeRow = typeMap.get(t.type);
    if (!typeRow) {
      typeRow = emptyTypeRow(t.type);
      typeMap.set(t.type, typeRow);
    }

    const actionable = isActionable(t.status);
    const hasDue = t.dueDate instanceof Date && !Number.isNaN(t.dueDate.getTime());
    const dueMs = hasDue ? (t.dueDate as Date).getTime() : null;

    if (t.status === 'pending') {
      row.pending += 1;
      pending += 1;
    } else if (t.status === 'in_progress') {
      row.inProgress += 1;
      inProgress += 1;
    } else if (t.status === 'completed') {
      row.completed += 1;
      completed += 1;
      typeRow.completed += 1;
    } else if (t.status === 'cancelled') {
      row.cancelled += 1;
      cancelled += 1;
    }

    if (actionable) {
      row.open += 1;
      open += 1;
      typeRow.actionable += 1;

      if (dueMs !== null) {
        withDueDate += 1;
        // Calendar-day buckets, not timestamp buckets: a task due 01:00 today
        // is dueToday at noon (the day has not rolled). Overdue means the due
        // day itself is behind us.
        if (dueMs < dayStart) {
          row.overdue += 1;
          overdue += 1;
          typeRow.overdue += 1;
          const daysPast = Math.floor((dayStart - dueMs) / DAY_MS);
          if (daysPast <= 2) aging.d0_2 += 1;
          else if (daysPast <= 7) aging.d3_7 += 1;
          else if (daysPast <= 14) aging.d8_14 += 1;
          else aging.d15plus += 1;
        } else if (dueMs < dayEnd) {
          row.dueToday += 1;
          dueToday += 1;
          typeRow.dueToday += 1;
        } else if (dueMs <= weekEnd) {
          row.dueThisWeek += 1;
          dueThisWeek += 1;
          typeRow.dueThisWeek += 1;
        }
      }
    }

    // Completion timeliness — windowed, uses updatedAt as completion proxy.
    if (t.status === 'completed' && dueMs !== null && t.updatedAt.getTime() >= since.getTime()) {
      completedWithDue += 1;
      if (t.updatedAt.getTime() <= dueMs) onTime += 1;
      else late += 1;
    }
  }

  const agents = [...byAgent.values()]
    .map((r) => ({
      ...r,
      completionRate: roundRate(r.completed, r.completed + r.open),
    }))
    .sort((a, b) => b.overdue - a.overdue || b.open - a.open || a.agentId.localeCompare(b.agentId));

  const byType = [...typeMap.values()].sort((a, b) => b.overdue - a.overdue || a.type.localeCompare(b.type));

  return {
    asOf: asOf.toISOString(),
    since: since.toISOString(),
    agents,
    totals: {
      pending,
      inProgress,
      open,
      completed,
      cancelled,
      overdue,
      dueToday,
      dueThisWeek,
      completionRate: roundRate(completed, completed + open),
    },
    followUp: {
      withDueDate,
      overdue,
      overdueRate: roundRate(overdue, withDueDate),
      dueToday,
      dueThisWeek,
      aging,
      completedWithDue,
      onTime,
      late,
      onTimeRate: roundRate(onTime, completedWithDue),
      byType,
    },
  };
}
