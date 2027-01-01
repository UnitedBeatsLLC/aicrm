'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * BoomTown-style operational reporting card (R4 agent accountability + R5
 * follow-up compliance).
 *
 * Rendered as two honest tables over Task rows: who is carrying work and how
 * far behind follow-ups are. The computation is server-side and unit-tested
 * (`src/lib/reporting/operational.ts`); this component only fetches and
 * renders it. Timeliness uses `updatedAt` as a completion proxy (schema has no
 * `completedAt`) — the callout below says so rather than hiding it.
 */

type AgentRow = {
  agentId: string;
  name: string | null;
  email: string | null;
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

type FollowUpCompliance = {
  withDueDate: number;
  overdue: number;
  overdueRate: number | null;
  dueToday: number;
  dueThisWeek: number;
  aging: { d0_2: number; d3_7: number; d8_14: number; d15plus: number };
  completedWithDue: number;
  onTime: number;
  late: number;
  onTimeRate: number | null;
  byType: Array<{
    type: string;
    actionable: number;
    overdue: number;
    dueToday: number;
    dueThisWeek: number;
    completed: number;
  }>;
};

type ReportPayload = {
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
  windowDays: number;
};

type Props = {
  /**
   * Present so the card satisfies DashboardShell's `PanelProps`. The API derives
   * tenant from the session (never from the client), so this is unused on purpose.
   */
  tenantId?: string;
  /** Optional override for the completion-timeliness window, in days. Default 30. */
  days?: number;
};

function pct(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}

export default function AccountabilityCard({ days = 30 }: Props) {
  const [data, setData] = useState<ReportPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/insights/accountability?days=${encodeURIComponent(String(days))}`, { cache: 'no-store' });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const serverErr =
          body && typeof body === 'object' && typeof (body as { error?: unknown }).error === 'string'
            ? (body as { error: string }).error
            : null;
        throw new Error(serverErr || `Request failed (${res.status})`);
      }
      setData(body as ReportPayload);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section
      className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
      aria-labelledby="accountability-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="accountability-heading" className="text-lg font-semibold text-gray-900">
            Agent accountability & follow-up compliance
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Who is carrying work, how far behind follow-ups are, and what is overdue —
            computed from task rows only.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          title="Reload accountability report"
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          <span>Could not load accountability report: {error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      {!error && loading && !data && (
        <p className="mt-6 text-sm text-gray-500" aria-live="polite">
          Computing…
        </p>
      )}

      {!error && data && (
        <>
          {/* R5 — follow-up compliance summary */}
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-md border border-gray-200 px-4 py-3">
              <div className="text-xs uppercase tracking-wide text-gray-500">Overdue</div>
              <div className="mt-1 text-2xl font-semibold text-red-700">
                {data.followUp.overdue}
                <span className="ml-1 text-sm font-normal text-gray-500">
                  / {data.followUp.withDueDate}
                </span>
              </div>
              <div className="text-xs text-gray-500">{pct(data.followUp.overdueRate)} of dated</div>
            </div>
            <div className="rounded-md border border-gray-200 px-4 py-3">
              <div className="text-xs uppercase tracking-wide text-gray-500">Due today</div>
              <div className="mt-1 text-2xl font-semibold text-indigo-700">{data.followUp.dueToday}</div>
              <div className="text-xs text-gray-500">same UTC day</div>
            </div>
            <div className="rounded-md border border-gray-200 px-4 py-3">
              <div className="text-xs uppercase tracking-wide text-gray-500">Due this week</div>
              <div className="mt-1 text-2xl font-semibold text-gray-900">{data.followUp.dueThisWeek}</div>
              <div className="text-xs text-gray-500">next 7 days</div>
            </div>
            <div className="rounded-md border border-gray-200 px-4 py-3">
              <div className="text-xs uppercase tracking-wide text-gray-500">On-time rate</div>
              <div className="mt-1 text-2xl font-semibold text-gray-900">
                {pct(data.followUp.onTimeRate)}
              </div>
              <div className="text-xs text-gray-500">
                {data.followUp.onTime} on time · {data.followUp.late} late
              </div>
            </div>
          </div>

          {/* Aging of overdue work */}
          <div className="mt-4 rounded-md border border-gray-200 px-4 py-3">
            <div className="text-xs uppercase tracking-wide text-gray-500">Overdue aging</div>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-gray-700">
              <span>0–2d: <strong>{data.followUp.aging.d0_2}</strong></span>
              <span>3–7d: <strong>{data.followUp.aging.d3_7}</strong></span>
              <span>8–14d: <strong>{data.followUp.aging.d8_14}</strong></span>
              <span>15d+: <strong>{data.followUp.aging.d15plus}</strong></span>
            </div>
          </div>

          {/* R4 — per-agent scoreboard */}
          <h3 className="mt-8 text-sm font-semibold text-gray-900">Agent scoreboard</h3>
          {data.agents.length === 0 ? (
            <div className="mt-3 rounded-md border border-dashed border-gray-300 px-4 py-6 text-sm text-gray-600">
              <p className="font-medium text-gray-900">No agents in this brokerage yet</p>
              <p className="mt-1">
                Add an agent and assign tasks to see accountability numbers here.
              </p>
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500">
                    <th className="py-2 pr-4">Agent</th>
                    <th className="py-2 pr-4">Open</th>
                    <th className="py-2 pr-4">Overdue</th>
                    <th className="py-2 pr-4">Due today</th>
                    <th className="py-2 pr-4">Due 7d</th>
                    <th className="py-2 pr-4">Completed</th>
                    <th className="py-2 pr-4">Completion</th>
                  </tr>
                </thead>
                <tbody>
                  {data.agents.map((a) => (
                    <tr key={a.agentId} className="border-b border-gray-100">
                      <td className="py-2 pr-4">
                        <div className="font-medium text-gray-900">{a.name ?? '—'}</div>
                        <div className="text-xs text-gray-500">{a.email ?? a.agentId}</div>
                      </td>
                      <td className="py-2 pr-4">{a.open}</td>
                      <td className="py-2 pr-4">
                        <span className={a.overdue > 0 ? 'font-semibold text-red-700' : 'text-gray-700'}>
                          {a.overdue}
                        </span>
                      </td>
                      <td className="py-2 pr-4">{a.dueToday}</td>
                      <td className="py-2 pr-4">{a.dueThisWeek}</td>
                      <td className="py-2 pr-4">{a.completed}</td>
                      <td className="py-2 pr-4">{pct(a.completionRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Breakdown by task type */}
          <h3 className="mt-8 text-sm font-semibold text-gray-900">By task type</h3>
          {data.followUp.byType.length === 0 ? (
            <p className="mt-3 text-sm text-gray-600">
              No tasks yet. Create a task to start tracking follow-up compliance.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500">
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Actionable</th>
                    <th className="py-2 pr-4">Overdue</th>
                    <th className="py-2 pr-4">Due today</th>
                    <th className="py-2 pr-4">Due 7d</th>
                    <th className="py-2 pr-4">Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {data.followUp.byType.map((t) => (
                    <tr key={t.type} className="border-b border-gray-100">
                      <td className="py-2 pr-4 font-medium text-gray-900">{t.type}</td>
                      <td className="py-2 pr-4">{t.actionable}</td>
                      <td className="py-2 pr-4">
                        <span className={t.overdue > 0 ? 'font-semibold text-red-700' : 'text-gray-700'}>
                          {t.overdue}
                        </span>
                      </td>
                      <td className="py-2 pr-4">{t.dueToday}</td>
                      <td className="py-2 pr-4">{t.dueThisWeek}</td>
                      <td className="py-2 pr-4">{t.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-4 text-xs text-gray-500">
            Point-in-time counts are exact. On-time vs late uses <code>updatedAt</code> as a
            completion proxy (the schema has no <code>completedAt</code>) over the last{' '}
            {data.windowDays} days, so the on-time rate is approximate at the boundary.
            Overdue means the due calendar day has passed — a task due 01:00 is due today
            at noon, not overdue.
          </p>
        </>
      )}
    </section>
  );
}
