'use client';
// W3 — Snapshots / provisioning: template bundle + apply action.
// Snapshot captures the current setup (pipelines, workflows, funnels/pages,
// branding); Apply copies it back into this tenant. Cross-tenant replication
// needs a platform-admin role the W4 matrix does not define — in-tenant only.

import { useCallback, useState } from 'react';
import useSWR from 'swr';

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(
      typeof body?.error === 'string' && body.error.trim()
        ? body.error
        : 'Failed to load setup templates.',
    );
  }
  return body;
};

type Summary = {
  pipelineCount: number;
  stageCount: number;
  workflowCount: number;
  triggerCount: number;
  actionCount: number;
  funnelCount: number;
  pageCount: number;
  hasSettings: boolean;
  isEmpty: boolean;
};

type TemplateRow = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  summary: Summary | null;
  invalid: string | null;
};

type ApplyResult = {
  applied: boolean;
  counts: {
    settingsApplied: boolean;
    pipelinesCreated: number;
    pipelinesSkipped: number;
    workflowsCreated: number;
    workflowsSkipped: number;
    funnelsCreated: number;
    funnelsSkipped: number;
    pagesCreated: number;
  };
};

function fmtDate(s: string) {
  return new Date(s).toLocaleString();
}

function SummaryChips({ s }: { s: Summary }) {
  const chips: string[] = [];
  if (s.pipelineCount) chips.push(s.pipelineCount + ' pipeline' + (s.pipelineCount === 1 ? '' : 's'));
  if (s.workflowCount) chips.push(s.workflowCount + ' workflow' + (s.workflowCount === 1 ? '' : 's'));
  if (s.funnelCount) chips.push(s.funnelCount + ' funnel' + (s.funnelCount === 1 ? '' : 's'));
  if (s.pageCount) chips.push(s.pageCount + ' page' + (s.pageCount === 1 ? '' : 's'));
  if (s.hasSettings) chips.push('branding');
  if (chips.length === 0) chips.push('empty');
  return (
    <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
      {chips.map((c) => (
        <span key={c} style={{ fontSize: 11, color: '#475569', background: '#f1f5f9', borderRadius: 999, padding: '2px 8px' }}>
          {c}
        </span>
      ))}
    </span>
  );
}

export default function SetupTemplatesCard() {
  const { data, error: loadError, isLoading, mutate } = useSWR<{ templates: TemplateRow[] }>(
    '/api/setup-templates',
    fetcher,
  );
  const templates: TemplateRow[] = data?.templates ?? [];

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmApplyId, setConfirmApplyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const snapshot = useCallback(async () => {
    if (!name.trim()) {
      setError('Give the snapshot a name first');
      return;
    }
    setBusy('snapshot');
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/setup-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          mode: 'snapshot',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((json as { error?: string })?.error || 'Failed to snapshot');
      setName('');
      setDescription('');
      setNotice('Snapshot saved as "' + (json as { template?: { name?: string } })?.template?.name + '".');
      await mutate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to snapshot');
    } finally {
      setBusy(null);
    }
  }, [name, description, mutate]);

  const apply = useCallback(
    async (t: TemplateRow) => {
      if (!t.summary) return;
      if (confirmApplyId !== t.id) {
        setConfirmApplyId(t.id);
        setConfirmDeleteId(null);
        return;
      }
      setBusy('apply:' + t.id);
      setError(null);
      setNotice(null);
      try {
        const res = await fetch(`/api/setup-templates/${encodeURIComponent(t.id)}/apply`, { method: 'POST' });
        const json = (await res.json().catch(() => ({}))) as Partial<ApplyResult> & { error?: string };
        if (!res.ok || !json.counts) throw new Error(json.error || 'Failed to apply');
        const c = json.counts;
        setConfirmApplyId(null);
        setNotice(
          'Applied. Created: ' +
            c.pipelinesCreated +
            ' pipelines, ' +
            c.workflowsCreated +
            ' workflows, ' +
            c.funnelsCreated +
            ' funnels (' +
            c.pagesCreated +
            ' pages). Skipped (already present): ' +
            c.pipelinesSkipped +
            ' / ' +
            c.workflowsSkipped +
            ' / ' +
            c.funnelsSkipped +
            '.'
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to apply');
      } finally {
        setBusy(null);
      }
    },
    [confirmApplyId]
  );

  const remove = useCallback(
    async (t: TemplateRow) => {
      if (confirmDeleteId !== t.id) {
        setConfirmDeleteId(t.id);
        setConfirmApplyId(null);
        return;
      }
      setBusy('delete:' + t.id);
      setError(null);
      setNotice(null);
      try {
        const res = await fetch(`/api/setup-templates/${encodeURIComponent(t.id)}`, { method: 'DELETE' });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((json as { error?: string })?.error || 'Failed to delete');
        setConfirmDeleteId(null);
        setNotice('Template deleted.');
        await mutate();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to delete');
      } finally {
        setBusy(null);
      }
    },
    [confirmDeleteId, mutate]
  );

  return (
    <div>
      <p style={{ fontSize: 13, color: '#64748b', marginTop: 0 }}>
        Capture a setup as a reusable bundle — pipelines, workflows, funnels and pages, plus
        branding — and re-apply it into this tenant. Applying never overwrites same-named items.
      </p>

      {error && (
        <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
          {error}
        </div>
      )}
      {notice && (
        <div role="status" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
          {notice}
        </div>
      )}

      <fieldset style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, marginBottom: 16 }}>
        <legend style={{ fontSize: 12, fontWeight: 600, color: '#475569', padding: '0 6px' }}>Snapshot current setup</legend>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
          <label style={{ fontSize: 12, color: '#475569' }}>
            Template name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Buyer-team starter" style={inputStyle} />
          </label>
          <label style={{ fontSize: 12, color: '#475569' }}>
            Description
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="optional" style={inputStyle} />
          </label>
        </div>
        <button type="button" onClick={snapshot} disabled={busy === 'snapshot'} style={primaryBtn}>
          {busy === 'snapshot' ? 'Capturing…' : 'Capture snapshot'}
        </button>
      </fieldset>

      {loadError ? (
        <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#b91c1c', fontSize: 13 }}>
          <span>{loadError instanceof Error ? loadError.message : 'Failed to load setup templates.'}</span>
          <button type="button" onClick={() => mutate()} style={smallBtn}>
            Retry
          </button>
        </div>
      ) : isLoading && !data ? (
        <p style={{ color: '#64748b', fontSize: 13 }}>Loading templates…</p>
      ) : templates.length === 0 ? (
        <p style={{ color: '#94a3b8', fontSize: 13 }}>No templates yet. Capture one above.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {templates.map((t) => (
            <div key={t.id} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, background: '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ fontSize: 14, display: 'block' }}>{t.name}</strong>
                  {t.description && (
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{t.description}</div>
                  )}
                  <div style={{ marginTop: 6 }}>
                    {t.invalid ? (
                      <span style={{ fontSize: 11, color: '#b91c1c' }}>Invalid bundle: {t.invalid}</span>
                    ) : t.summary ? (
                      <SummaryChips s={t.summary} />
                    ) : null}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>
                    Captured {fmtDate(t.createdAt)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {confirmApplyId === t.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => apply(t)}
                        disabled={busy !== null}
                        style={{ ...smallBtn, background: '#2563eb', color: '#fff', borderColor: '#2563eb' }}
                      >
                        {busy === 'apply:' + t.id ? 'Applying…' : 'Confirm Apply'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmApplyId(null)}
                        disabled={busy !== null}
                        style={smallBtn}
                      >
                        Cancel
                      </button>
                    </>
                  ) : confirmDeleteId === t.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => remove(t)}
                        disabled={busy !== null}
                        style={{ ...smallBtn, background: '#dc2626', color: '#fff', borderColor: '#dc2626' }}
                      >
                        {busy === 'delete:' + t.id ? 'Deleting…' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={busy !== null}
                        style={smallBtn}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => apply(t)}
                        disabled={busy !== null || !t.summary || t.summary.isEmpty}
                        title={t.summary?.isEmpty ? 'Bundle is empty — nothing to apply' : undefined}
                        style={smallBtn}
                      >
                        {busy === 'apply:' + t.id ? 'Applying…' : 'Apply'}
                      </button>
                      <button type="button" onClick={() => remove(t)} disabled={busy !== null} style={smallBtn}>
                        {busy === 'delete:' + t.id ? 'Deleting…' : 'Delete'}
                      </button>
                    </>
                  )}
                </div>
              </div>
              {confirmApplyId === t.id && (
                <p role="status" style={{ fontSize: 12, color: '#475569', marginTop: 8, marginBottom: 0 }}>
                  Apply &ldquo;{t.name}&rdquo; to this tenant? Copies pipelines, workflows, funnels, and branding (same-named items are skipped; copied workflows start inactive and pages unpublished).
                </p>
              )}
              {confirmDeleteId === t.id && (
                <p role="alert" style={{ fontSize: 12, color: '#b91c1c', marginTop: 8, marginBottom: 0 }}>
                  Delete template &ldquo;{t.name}&rdquo;? Your live tenant setup will not be changed.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  marginTop: 4,
  padding: '6px 8px',
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  fontSize: 13,
};

const primaryBtn: React.CSSProperties = {
  marginTop: 10,
  padding: '8px 16px',
  background: '#2563eb',
  color: '#fff',
  border: 'none',
  borderRadius: 6,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};

const smallBtn: React.CSSProperties = {
  padding: '4px 10px',
  background: '#f1f5f9',
  color: '#334155',
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  fontSize: 12,
  cursor: 'pointer',
};
