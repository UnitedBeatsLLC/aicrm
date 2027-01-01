'use client';
// W1 — Custom domain settings panel.
// Records which domain the tenant wants mapped to their branded app.
// Actual DNS + edge routing is ops-side (BLOCKED-ON-ROBERT class) — this panel
// stores the mapping and shows the CNAME to publish.

import { useCallback, useEffect, useState } from 'react';
import useSWR from 'swr';

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error((body as { error?: string })?.error || 'Failed to load domain settings') as Error & {
      status?: number;
    };
    err.status = r.status;
    throw err;
  }
  return body as { domain: string | null };
};

// Displayed as the CNAME target tenants publish. Platform operator assigns the
// real host when the domain is wired up at the edge — this is the instructions
// value, not a live DNS answer.
const CNAME_TARGET = 'domains.aicrm.app';

export default function DomainSettingsCard() {
  const { data, mutate, isLoading, error: loadError } = useSWR<{ domain: string | null }>(
    '/api/settings/domain',
    fetcher,
    { shouldRetryOnError: false }
  );
  const current: string | null = data?.domain ?? null;
  const loadErrStatus = (loadError as (Error & { status?: number }) | undefined)?.status;
  const isForbidden = loadErrStatus === 403;

  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setDraft(current ?? '');
    setSaved(null);
    setConfirmClear(false);
  }, [current]);

  const save = useCallback(
    async (value: string | null) => {
      setBusy(true);
      setError(null);
      setSaved(null);
      setConfirmClear(false);
      try {
        const res = await fetch('/api/settings/domain', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ domain: value }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((json as { error?: string })?.error || 'Failed to save domain');
        setSaved((json as { domain?: string | null })?.domain ?? 'cleared');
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

      {isForbidden && (
        <div
          role="status"
          style={{
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            color: '#475569',
            padding: '10px 12px',
            borderRadius: 8,
            fontSize: 13,
            marginBottom: 12,
          }}
        >
          You do not have permission to view or edit custom domain settings. Ask a brokerage administrator if you need access.
        </div>
      )}

      {loadError && !isForbidden && (
        <div
          role="alert"
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '8px 12px',
            borderRadius: 8,
            fontSize: 13,
            marginBottom: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>{(loadError as Error).message}</span>
          <button
            type="button"
            onClick={() => void mutate()}
            style={{
              padding: '4px 10px',
              background: '#fff',
              color: '#b91c1c',
              border: '1px solid #fca5a5',
              borderRadius: 6,
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      )}

      {error && (
        <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
          {error}
        </div>
      )}
      {saved && (
        <div role="status" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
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
              background: loadError ? '#dc2626' : current ? '#059669' : '#94a3b8',
              borderRadius: 999,
              padding: '2px 10px',
            }}
          >
            {isLoading ? '…' : isForbidden ? 'Restricted' : loadError ? 'Unavailable' : current ? 'Domain set' : 'No domain mapped'}
          </span>
        </div>

        {!isForbidden && (
          <>
            <label htmlFor="custom-domain-input" style={{ fontSize: 12, color: '#475569', display: 'block' }}>
              Custom domain
              <input
                id="custom-domain-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && draft.trim() && !busy && save(draft.trim())}
                placeholder="app.yourbrokerage.com"
                disabled={Boolean(loadError)}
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

            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => save(draft.trim() || null)}
                disabled={busy || !draft.trim() || Boolean(loadError)}
                title={!draft.trim() ? 'Enter a domain to save' : 'Save custom domain'}
                style={{
                  padding: '8px 16px',
                  background: '#2563eb',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: busy || !draft.trim() || loadError ? 'default' : 'pointer',
                  opacity: busy || !draft.trim() || loadError ? 0.6 : 1,
                }}
              >
                {busy ? 'Saving…' : 'Save domain'}
              </button>
              {current && !confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  disabled={busy || Boolean(loadError)}
                  title="Remove custom domain mapping"
                  style={{
                    padding: '8px 16px',
                    background: '#f1f5f9',
                    color: '#334155',
                    border: '1px solid #cbd5e1',
                    borderRadius: 6,
                    fontSize: 13,
                    cursor: busy || loadError ? 'default' : 'pointer',
                  }}
                >
                  Clear
                </button>
              )}
              {current && confirmClear && (
                <>
                  <button
                    type="button"
                    onClick={() => void save(null)}
                    disabled={busy}
                    style={{
                      padding: '8px 16px',
                      background: '#dc2626',
                      color: '#fff',
                      border: 'none',
                      borderRadius: 6,
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: busy ? 'default' : 'pointer',
                    }}
                  >
                    {busy ? 'Clearing…' : 'Confirm clear'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    disabled={busy}
                    style={{
                      padding: '8px 16px',
                      background: '#fff',
                      color: '#334155',
                      border: '1px solid #cbd5e1',
                      borderRadius: 6,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          </>
        )}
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
