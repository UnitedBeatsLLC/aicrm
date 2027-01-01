'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * R3 attribution / source reporting card — "what marketing actually works".
 *
 * One table over `Contact.source` buckets with lead-to-close conversion, plus
 * a proportional bar so the dominant sources are visible at a glance. The
 * computation is pure and unit-tested (`src/lib/reporting/attribution.ts`);
 * this component only fetches and renders it. Unattributed contacts land in an
 * "Unknown" bucket rather than being dropped (see the lib's caveat 1).
 */

type SourceRow = {
  source: string;
  contacts: number;
  leads: number;
  active: number;
  hot: number;
  won: number;
  lost: number;
  winRate: number | null;
};

type AttributionPayload = {
  days: number;
  since: string;
  rows: SourceRow[];
  totals: Omit<SourceRow, 'source'>;
};

type Props = {
  /**
   * Present so the card satisfies DashboardShell's `PanelProps`. The API derives
   * tenant from the session (never from the client), so this is unused on purpose.
   */
  tenantId?: string;
  /** Window in days for Contact.createdAt. Default 90. */
  days?: number;
};

function pct(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}

export default function AttributionCard({ days = 90 }: Props) {
  const [data, setData] = useState<AttributionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/insights/attribution?days=${encodeURIComponent(String(days))}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      setData(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load attribution report');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="p-4 text-sm text-gray-500">Loading attribution report…</div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="p-4">
        <p className="text-sm text-red-600">{error}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-2 text-sm text-blue-600 hover:underline"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data || data.rows.length === 0) {
    return (
      <div className="p-4 text-sm text-gray-500">
        No contacts created in the last {data?.days ?? days} days.
      </div>
    );
  }

  const maxContacts = Math.max(...data.rows.map((r) => r.contacts), 1);

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium text-gray-700">
          Source attribution — last {data.days} days
        </h3>
        <span className="text-xs text-gray-400">
          {data.totals.contacts} contacts · {data.totals.leads} leads · win rate{' '}
          {pct(data.totals.winRate)}
        </span>
      </div>

      {/* Proportional bars — dominant sources visible at a glance */}
      <div className="space-y-1">
        {data.rows.map((row) => (
          <div key={row.source} className="flex items-center gap-2 text-xs">
            <span className="w-28 truncate text-gray-600" title={row.source}>
              {row.source}
            </span>
            <div className="flex-1 bg-gray-100 rounded">
              <div
                className="h-2 rounded bg-blue-500"
                style={{ width: `${Math.round((row.contacts / maxContacts) * 100)}%` }}
              />
            </div>
            <span className="w-8 text-right text-gray-500">{row.contacts}</span>
          </div>
        ))}
      </div>

      {/* Detail table */}
      <div className="overflow-x-auto">
        <table className="min-w-full text-xs">
          <thead>
            <tr className="border-b text-left text-gray-500">
              <th className="py-1.5 pr-2 font-medium">Source</th>
              <th className="py-1.5 pr-2 font-medium">Contacts</th>
              <th className="py-1.5 pr-2 font-medium">Leads</th>
              <th className="py-1.5 pr-2 font-medium">Active</th>
              <th className="py-1.5 pr-2 font-medium">Hot</th>
              <th className="py-1.5 pr-2 font-medium">Won</th>
              <th className="py-1.5 pr-2 font-medium">Lost</th>
              <th className="py-1.5 pr-2 font-medium" title="won / (won + lost). In-flight leads excluded.">
                Win rate
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.source} className="border-b border-gray-50">
                <td className="py-1.5 pr-2 max-w-[10rem] truncate" title={row.source}>
                  {row.source}
                </td>
                <td className="py-1.5 pr-2">{row.contacts}</td>
                <td className="py-1.5 pr-2">{row.leads}</td>
                <td className="py-1.5 pr-2">{row.active}</td>
                <td className="py-1.5 pr-2">{row.hot}</td>
                <td className="py-1.5 pr-2">{row.won}</td>
                <td className="py-1.5 pr-2">{row.lost}</td>
                <td className="py-1.5 pr-2">{pct(row.winRate)}</td>
              </tr>
            ))}
            <tr className="font-medium text-gray-700">
              <td className="py-1.5 pr-2">All sources</td>
              <td className="py-1.5 pr-2">{data.totals.contacts}</td>
              <td className="py-1.5 pr-2">{data.totals.leads}</td>
              <td className="py-1.5 pr-2">{data.totals.active}</td>
              <td className="py-1.5 pr-2">{data.totals.hot}</td>
              <td className="py-1.5 pr-2">{data.totals.won}</td>
              <td className="py-1.5 pr-2">{data.totals.lost}</td>
              <td className="py-1.5 pr-2">{pct(data.totals.winRate)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="text-[10px] text-gray-400">
        Source is free-text on the contact record — spellings are not merged.
        Win rate = won / (won + lost); in-flight leads are excluded from the
        denominator. Contacts without a Lead row count in Contacts but not Leads.
      </p>
    </div>
  );
}
