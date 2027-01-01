'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * R6 custom report builder — "answer a question we didn't anticipate".
 *
 * Pick a dimension, a metric, and a window; get a table. The computation is
 * pure and unit-tested (`src/lib/reporting/custom-report.ts`); this component
 * only fetches and renders it. Saved reports persist server-side via
 * `SavedReport` + `/api/reports/saved`. The last-used config is also kept in
 * localStorage so a fresh page load restores the previous pick.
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

type SavedReport = {
  id: string;
  name: string;
  config: { dimension?: string; metric?: string; days?: number };
  createdAt: string;
  updatedAt: string;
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
  { value: 'hot', label: 'Hot' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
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

export default function CustomReportBuilder({}: Props) {
  const [dimension, setDimension] = useState<string>('source');
  const [metric, setMetric] = useState<string>('contacts');
  const [days, setDays] = useState<string>('90');
  const [data, setData] = useState<ReportPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [savedReports, setSavedReports] = useState<SavedReport[]>([]);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveOk, setSaveOk] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Restore the last-used config from localStorage.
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

  const loadSaved = useCallback(async () => {
    setSavedError(null);
    try {
      const res = await fetch('/api/reports/saved', { credentials: 'include' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((body as { error?: string })?.error ?? `Failed to load saved reports (${res.status})`);
      }
      setSavedReports(Array.isArray((body as { reports?: unknown })?.reports) ? (body as { reports: SavedReport[] }).reports : []);
    } catch (e) {
      setSavedError(e instanceof Error ? e.message : 'Failed to load saved reports');
    }
  }, []);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const fetchReport = useCallback(async (dim: string, met: string, win: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/insights/custom-report?dimension=${encodeURIComponent(dim)}&metric=${encodeURIComponent(met)}&days=${encodeURIComponent(win)}`,
        { credentials: 'include' }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string })?.error ?? `Request failed (${res.status})`);
      }
      setData(await res.json());
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ dimension: dim, metric: met, days: win }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, []);

  const load = useCallback(() => fetchReport(dimension, metric, days), [fetchReport, dimension, metric, days]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveReport = useCallback(async () => {
    const name = saveName.trim();
    if (!name) return;
    setSaving(true);
    setSaveOk(null);
    setSaveError(null);
    try {
      const res = await fetch('/api/reports/saved', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          config: { dimension, metric, days: parseInt(days, 10) },
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string })?.error ?? `Save failed (${res.status})`);
      }
      setSaveName('');
      setSaveOk('Report saved.');
      await loadSaved();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Failed to save report');
    } finally {
      setSaving(false);
    }
  }, [saveName, dimension, metric, days, loadSaved]);

  const loadReport = useCallback(
    (r: SavedReport) => {
      const nextDim = r.config.dimension ?? dimension;
      const nextMet = r.config.metric ?? metric;
      const nextDays = r.config.days ? String(r.config.days) : days;
      setDimension(nextDim);
      setMetric(nextMet);
      setDays(nextDays);
      setSaveOk(null);
      setSaveError(null);
      void fetchReport(nextDim, nextMet, nextDays);
    },
    [dimension, metric, days, fetchReport]
  );

  const deleteReport = useCallback(
    async (id: string) => {
      setDeletingId(id);
      setDeleteError(null);
      setSaveOk(null);
      try {
        const res = await fetch(`/api/reports/saved/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          credentials: 'include',
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error((err as { error?: string })?.error ?? `Delete failed (${res.status})`);
        }
        setConfirmDeleteId(null);
        await loadSaved();
      } catch (e) {
        setDeleteError(e instanceof Error ? e.message : 'Failed to delete saved report');
      } finally {
        setDeletingId(null);
      }
    },
    [loadSaved]
  );

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-medium text-gray-700">Custom report</h3>
          <p className="text-xs text-gray-500">
            Pick a dimension and metric. Saved reports persist to your account.
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-[10px] text-gray-500">Dimension</span>
          <select
            value={dimension}
            onChange={(e) => setDimension(e.target.value)}
            className="rounded border border-gray-200 px-2 py-1.5 text-xs"
          >
            {DIMENSIONS.map((d) => (
              <option key={d.value} value={d.value}>{d.label}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[10px] text-gray-500">Metric</span>
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
            className="rounded border border-gray-200 px-2 py-1.5 text-xs"
          >
            {METRICS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[10px] text-gray-500">Window</span>
          <select
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="rounded border border-gray-200 px-2 py-1.5 text-xs"
          >
            {WINDOWS.map((w) => (
              <option key={w.value} value={w.value}>{w.label}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          title={loading ? 'Running report…' : 'Run report with selected filters'}
          className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Loading…' : 'Run'}
        </button>
      </div>

      {/* Save / load saved reports */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          aria-label="Saved report name"
          value={saveName}
          onChange={(e) => setSaveName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && saveName.trim() && !saving) {
              e.preventDefault();
              void saveReport();
            }
          }}
          placeholder="Report name…"
          className="rounded border border-gray-200 px-2 py-1.5 text-xs w-48"
        />
        <button
          type="button"
          onClick={() => void saveReport()}
          disabled={saving || !saveName.trim()}
          title={!saveName.trim() ? 'Enter a name to save this report' : 'Save current report configuration'}
          className="rounded border border-gray-200 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-40"
        >
          {saving ? 'Saving…' : 'Save report'}
        </button>
        {saveOk && <span role="status" className="text-xs text-green-600">{saveOk}</span>}
        {saveError && <span role="alert" className="text-xs text-red-600">{saveError}</span>}
      </div>

      {savedError && (
        <div role="alert" className="flex items-center gap-2 text-xs text-red-600">
          <span>{savedError}</span>
          <button
            type="button"
            onClick={() => void loadSaved()}
            className="text-blue-600 hover:underline font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {deleteError && (
        <p role="alert" className="text-xs text-red-600">
          {deleteError}
        </p>
      )}

      {savedReports.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] text-gray-500">Saved:</span>
          {savedReports.map((r) => (
            <span key={r.id} className="inline-flex items-center gap-1 rounded border border-gray-200 px-2 py-1 text-xs">
              {confirmDeleteId === r.id ? (
                <>
                  <span className="text-red-700">Delete &ldquo;{r.name}&rdquo;?</span>
                  <button
                    type="button"
                    disabled={deletingId === r.id}
                    onClick={() => void deleteReport(r.id)}
                    className="text-red-600 hover:underline font-medium disabled:opacity-50"
                  >
                    {deletingId === r.id ? 'Deleting…' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === r.id}
                    onClick={() => setConfirmDeleteId(null)}
                    className="text-gray-500 hover:underline"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => loadReport(r)}
                    aria-label={`Run saved report ${r.name}`}
                    className="text-blue-600 hover:underline"
                  >
                    {r.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteId(r.id);
                      setDeleteError(null);
                    }}
                    aria-label={`Delete saved report ${r.name}`}
                    title={`Delete ${r.name}`}
                    className="text-gray-400 hover:text-red-500"
                  >
                    ×
                  </button>
                </>
              )}
            </span>
          ))}
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-center gap-3 text-sm text-red-600">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Report table */}
      {data && (
        <>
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

          <p className="text-[10px] text-gray-400">
            Source is free-text — spellings are not merged. Win rate = won / (won + lost);
            in-flight leads excluded. Date window filters Contact.createdAt. Saved
            reports persist to your account; the last-used config is also kept in
            this browser.
          </p>
        </>
      )}
    </div>
  );
}
