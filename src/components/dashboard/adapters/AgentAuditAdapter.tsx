'use client';

import { useCallback, useEffect, useState } from 'react';
import AgentAuditPanel from '@/components/AgentAuditPanel';

/**
 * Container for the presentational `AgentAuditPanel`.
 *
 * WHY AN ADAPTER AT ALL: `AgentAuditPanel({ logs })` is a dumb component by design —
 * it renders whatever it is given. Someone had to own fetching, loading, and the empty
 * state, and nothing did, which is precisely why the panel was unreachable. This is
 * that missing container layer, not a stub.
 *
 * Shape note: `AgentAuditPanel`'s local `AuditLog` interface is `{id, action, reasoning,
 * createdAt}` and the API returns exactly those fields via a `select`, so no mapping is
 * needed. The API is deliberately read-only — see `src/app/api/audit/route.ts`.
 */
interface AuditLog {
  id: string;
  action: string;
  reasoning: string;
  createdAt: string | Date;
}

export default function AgentAuditAdapter() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState('loading');
    setError(null);
    try {
      const res = await fetch('/aicrm/api/audit?limit=50', { cache: 'no-store' });
      const body = (await res.json().catch(() => ({}))) as { logs?: AuditLog[]; error?: string };
      if (!res.ok) throw new Error(body.error ?? `Audit request failed (${res.status})`);
      setLogs(body.logs ?? []);
      setState('ready');
    } catch (e) {
      // Surfaced, not swallowed: a silent empty list would look like "nothing
      // happened", which is the wrong conclusion to draw from a failed fetch.
      setError(e instanceof Error ? e.message : 'Failed to load audit log');
      setState('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === 'loading') {
    return <div className="p-4 text-sm text-gray-500">Loading audit log…</div>;
  }

  if (state === 'error') {
    return (
      <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        <p className="font-medium">Could not load the audit log.</p>
        <p className="mt-1">{error}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 rounded-md bg-red-600 px-3 py-1.5 text-white hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return <AgentAuditPanel logs={logs} />;
}
