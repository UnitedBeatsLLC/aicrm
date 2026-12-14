'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * R6 custom report builder — "answer a question we didn't anticipate".
 *
 * Pick a dimension, a metric, and a window; get a table. The computation is
 * pure and unit-tested (`src/lib/reporting/custom-report.ts`); this component
 * only fetches and renders it. "Saved" reports live in localStorage for now —
 * server-side persistence needs a `SavedReport` model the schema does not
 * have, and we do not invent one.
 */

type ReportGroup = {
  key: string;
  label: string | null;
  contacts: number;
  leads: number;
  hot: number;
  won: number;
  lost: number;
  winRate: number | null;
};

type ReportPayload = {
  days: number;
  since: string;
  dimension: string;
  metric: string;
  groups: ReportGroup[];
  totals: Omit<ReportGroup, 'key' | 'label'>;
};

type Props = {
  /** Present so the card satisfies DashboardShell's `PanelProps`. Unused — the API derives tenant from the session. */
  tenantId?: string;
};

const DIMENSIONS = [
  { value: 'source', label: 'Source' },
  { value: 'stage', label: 'Stage' },
  { value: 'agent', label: 'Agent' },
  { value: 'leadStatus', label: 'Lead status' },
] as const;

const METRICS = [
  { value: 'contacts', label: 'Contacts' },
  { value: 'leads', label: 'Leads' },
  { value: 'hot', label: 'Hot leads' },
  { value: 'won', label: 'Closed won' },
  { value: 'lost', label: 'Closed lost' },
  { value: 'winRate', label: 'Win rate' },
] as const;

const WINDOWS = [
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '180', label: '180 days' },
  { value: '365', label: '365 days' },
] as const;

const STORAGE_KEY = 'aicrm.custom-report.config';

function pct(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}

function metricCell(group: ReportGroup, metric: string): string {
  switch (metric) {
    case 'contacts':
      return String(group.contacts);
    case 'leads':
      return String(group.leads);
    case 'hot':
      return String(group.hot);
    case 'won':
      return String(group.won);
    case 'lost':
      return String(group.lost);
    case 'winRate':
      return pct(group.winRate);
    default:
      return '—';
  }
}

export default function CustomReportBuilder({}: Props) {
  const [dimension, setDimension] = useState<string>('source');
  const [metric, setMetric] = useState<string>('contacts');
  const [days, setDays] = useState<string>('90');
  const [data, setData] = useState<ReportPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Restore the last-used config from localStorage ("saved" reports, v1).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { dimension?: string; metric?: string; days?: string };
      if (saved.dimension) setDimension(saved.dimension);
      if (saved.metric) setMetric(saved.metric);
      if (saved.days) setDays(saved.days);
    } catch {
      // corrupt storage is not worth breaking the page over
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/insights/custom-report?dimension=${dimension}&metric=${metric}&days=${days}`,
        { credentials: 'include' }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      setData(await res.json());
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ dimension, metric, days }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [dimension, metric, days]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const maxVal = data
    ? Math.max(
        ...data.groups.map((g) => {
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
              return g.winRate ?? 0;
            default:
              return 0;
          }
        }),
        1
      )
    : 1;

  return (
    <div className="p-4 space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-gray-600">
          Group by
          <select
            value={dimension}
            onChange={(e) => setDimension(e.target.value)}
            className="rounded border-gray-300 text-sm"
          >
            {DIMENSIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-600">
          Metric
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
            className="rounded border-gray-300 text-sm"
          >
            {METRICS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-600">
          Window
          <select
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="rounded border-gray-300 text-sm"
          >
            {WINDOWS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Running…' : 'Run report'}
        </button>
      </div>

      {error && (
        <div>
          <p className="text-sm text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-1 text-sm text-blue-600 hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !data && <p className="text-sm text-gray-500">Loading…</p>}

      {data && !error && (
        <>
          <div className="text-xs text-gray-500">
            {data.groups.length} group{data.groups.length === 1 ? '' : 's'} ·{' '}
            {data.totals.contacts} contacts · last {data.days} days
          </div>

          {data.groups.length === 0 ? (
            <p className="text-sm text-gray-500">
              No contacts created in the last {data.days} days.
            </p>
          ) : (
            <div className="space-y-2">
              {data.groups.map((g) => {
                const raw =
                  metric === 'winRate' ? g.winRate ?? 0 : (g as Record<string, unknown>)[metric] as number;
                return (
                  <div key={g.key} className="flex items-center gap-2 text-xs">
                    <span
                      className="w-32 truncate text-gray-600"
                      title={g.label ?? g.key}
                    >
                      {g.label ?? g.key}
                    </span>
                    <div className="flex-1 bg-gray-100 rounded">
                      <div
                        className="h-2 rounded bg-indigo-500"
                        style={{ width: `${Math.round((raw / maxVal) * 100)}%` }}
                      />
                    </div>
                    <span className="w-12 text-right text-gray-500">
                      {metricCell(g, metric)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Detail table */}
          {data.groups.length > 0 && (
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-gray-500">
                    <th className="py-1.5 pr-2 font-medium">
                      {DIMENSIONS.find((d) => d.value === dimension)?.label ?? dimension}
                    </th>
                    <th className="py-1.5 pr-2 font-medium">Contacts</th>
                    <th className="py-1.5 pr-2 font-medium">Leads</th>
                    <th className="py-1.5 pr-2 font-medium">Hot</th>
                    <th className="py-1.5 pr-2 font-medium">Won</th>
                    <th className="py-1.5 pr-2 font-medium">Lost</th>
                    <th className="py-1.5 pr-2 font-medium">Win rate</th>
                  </tr>
                </thead>
                <tbody>
                  {data.groups.map((g) => (
                    <tr key={g.key} className="border-b border-gray-50">
                      <td className="py-1.5 pr-2 max-w-[12rem] truncate" title={g.label ?? g.key}>
                        {g.label ?? g.key}
                      </td>
                      <td className="py-1.5 pr-2">{g.contacts}</td>
                      <td className="py-1.5 pr-2">{g.leads}</td>
                      <td className="py-1.5 pr-2">{g.hot}</td>
                      <td className="py-1.5 pr-2">{g.won}</td>
                      <td className="py-1.5 pr-2">{g.lost}</td>
                      <td className="py-1.5 pr-2">{pct(g.winRate)}</td>
                    </tr>
                  ))}
                  <tr className="font-medium text-gray-700">
                    <td className="py-1.5 pr-2">All</td>
                    <td className="py-1.5 pr-2">{data.totals.contacts}</td>
                    <td className="py-1.5 pr-2">{data.totals.leads}</td>
                    <td className="py-1.5 pr-2">{data.totals.hot}</td>
                    <td className="py-1.5 pr-2">{data.totals.won}</td>
                    <td className="py-1.5 pr-2">{data.totals.lost}</td>
                    <td className="py-1.5 pr-2">{pct(data.totals.winRate)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <p className="text-[10px] text-gray-400">
            Source is free-text — spellings are not merged. Win rate = won / (won + lost);
            in-flight leads excluded. Date window filters Contact.createdAt. Your
            last-used config is saved in this browser (localStorage) — server-side
            saved reports need a SavedReport model the schema does not carry.
          </p>
        </>
      )}
    </div>
  );
}
