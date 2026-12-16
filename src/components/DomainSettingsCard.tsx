'use client';
// W1 — Custom domain settings panel.
// Records which domain the tenant wants mapped to their branded app.
// Actual DNS + edge routing is ops-side (BLOCKED-ON-ROBERT class) — this panel
// stores the mapping and shows the CNAME to publish.

import { useCallback, useEffect, useState } from 'react';
import useSWR from 'swr';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

// Displayed as the CNAME target tenants publish. Platform operator assigns the
// real host when the domain is wired up at the edge — this is the instructions
// value, not a live DNS answer.
const CNAME_TARGET = 'domains.aicrm.app';

export default function DomainSettingsCard() {
  const { data, mutate, isLoading } = useSWR('/api/settings/domain', fetcher);
  const current: string | null = data?.domain ?? null;

  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    setDraft(current ?? '');
    setSaved(null);
  }, [current]);

  const save = useCallback(
    async (value: string | null) => {
      setBusy(true);
      setError(null);
      setSaved(null);
      try {
        const res = await fetch('/api/settings/domain', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ domain: value }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to save domain');
        setSaved(json.domain ?? 'cleared');
        await mutate();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to save domain');
      } finally {
        setBusy(false);
      }
    },
    [mutate]
  );

  return (
    <div>
      <p style={{ fontSize: 13, color: '#64748b', marginTop: 0 }}>
        Map your own domain to the branded app and pages. The panel records the mapping; DNS
        records you publish make it live.
      </p>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
          {error}
        </div>
      )}
      {saved && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
          {saved === 'cleared' ? 'Domain cleared.' : <>Saved — <code>{saved}</code> is now your mapped domain.</>}
        </div>
      )}

      <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 14, background: '#fff', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Status</span>
          <span
            style={{
              fontSize: 11,
              color: '#fff',
              background: current ? '#059669' : '#94a3b8',
              borderRadius: 999,
              padding: '2px 10px',
            }}
          >
            {isLoading ? '…' : current ? 'Domain set' : 'No domain mapped'}
          </span>
        </div>

        <label style={{ fontSize: 12, color: '#475569', display: 'block' }}>
          Custom domain
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && draft.trim() && save(draft.trim())}
            placeholder="app.yourbrokerage.com"
            style={{
              display: 'block',
              width: '100%',
              boxSizing: 'border-box',
              marginTop: 4,
              padding: '8px 10px',
              border: '1px solid #cbd5e1',
              borderRadius: 6,
              fontSize: 13,
            }}
          />
        </label>

        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button
            onClick={() => save(draft.trim() || null)}
            disabled={busy || !draft.trim()}
            style={{
              padding: '8px 16px',
              background: '#2563eb',
              color: '#fff',
              border: 'none',
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 600,
              cursor: busy ? 'default' : 'pointer',
              opacity: busy || !draft.trim() ? 0.6 : 1,
            }}
          >
            {busy ? 'Saving…' : 'Save domain'}
          </button>
          {current && (
            <button
              onClick={() => save(null)}
              disabled={busy}
              style={{
                padding: '8px 16px',
                background: '#f1f5f9',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: 6,
                fontSize: 13,
                cursor: busy ? 'default' : 'pointer',
              }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <fieldset style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 14, background: '#f8fafc' }}>
        <legend style={{ fontSize: 12, fontWeight: 600, color: '#475569', padding: '0 6px' }}>DNS to publish</legend>
        <p style={{ fontSize: 12, color: '#475569', margin: '0 0 10px' }}>
          Add a CNAME record at your DNS provider pointing your domain at the platform host:
        </p>
        <div
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 12,
            background: '#0f172a',
            color: '#e2e8f0',
            padding: '10px 12px',
            borderRadius: 6,
            overflowX: 'auto',
          }}
        >
          <div>
            <span style={{ color: '#94a3b8' }}>Type</span> CNAME
          </div>
          <div>
            <span style={{ color: '#94a3b8' }}>Name</span> {current || 'your-subdomain'}
          </div>
          <div>
            <span style={{ color: '#94a3b8' }}>Value</span> {CNAME_TARGET}
          </div>
        </div>
        <p style={{ fontSize: 11, color: '#94a3b8', margin: '10px 0 0' }}>
          Edge routing and certificate provisioning are completed by the platform operator once the
          record is published — this panel records the mapping only.
        </p>
      </fieldset>
    </div>
  );
}
