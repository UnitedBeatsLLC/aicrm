'use client';
// L6 — Documents/contracts: paperwork list + e-sign status tracking.
// File upload is local (uploads/); actual e-sign delivery is provider-gated
// (BLOCKED-ON-ROBERT class) — status transitions are human-in-the-loop.

import { useCallback, useRef, useState } from 'react';
import useSWR from 'swr';

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((body as { error?: string })?.error || 'Failed to load documents');
  }
  return {
    documents: Array.isArray((body as { documents?: unknown })?.documents)
      ? (body as { documents: DocumentRow[] }).documents
      : [],
  };
};

const STATUS_COLOR: Record<string, string> = {
  draft: '#64748b',
  sent: '#d97706',
  signed: '#059669',
  declined: '#dc2626',
  expired: '#94a3b8',
};

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  sent: 'Sent for Signature',
  signed: 'Signed',
  declined: 'Declined',
  expired: 'Expired',
};

const KIND_LABEL: Record<string, string> = {
  contract: 'Contract',
  disclosure: 'Disclosure',
  addendum: 'Addendum',
  other: 'Other',
};

type DocumentRow = {
  id: string;
  name: string;
  kind: string;
  status: string;
  notes: string | null;
  fileName: string | null;
  fileSize: number | null;
  sentAt: string | null;
  signedAt: string | null;
  createdAt: string;
  property: { id: string; address: string; city: string } | null;
  contact: { id: string; firstName: string; lastName: string | null } | null;
  transaction: { id: string; status: string } | null;
};

function fmtDate(s: string | null) {
  if (!s) return '—';
  return new Date(s).toLocaleDateString();
}

function fmtSize(n: number | null) {
  if (!n) return '';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
  return (n / (1024 * 1024)).toFixed(1) + ' MB';
}

export default function DocumentsCard() {
  const { data, mutate, error: loadError, isLoading } = useSWR<{ documents: DocumentRow[] }>(
    '/api/documents?limit=50',
    fetcher
  );
  const documents: DocumentRow[] = data?.documents ?? [];

  const [name, setName] = useState('');
  const [kind, setKind] = useState('contract');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const createDocument = useCallback(async () => {
    if (!name.trim()) {
      setError('Name is required');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), kind, notes: notes.trim() || null }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((json as { error?: string })?.error || 'Failed to create document');
      setName('');
      setNotes('');
      await mutate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create document');
    } finally {
      setBusy(false);
    }
  }, [name, kind, notes, mutate]);

  const setStatus = useCallback(
    async (id: string, status: string) => {
      if (updatingId) return;
      setUpdatingId(id);
      setError(null);
      try {
        const res = await fetch(`/api/documents/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error((json as { error?: string })?.error || 'Failed to update document status');
        }
        await mutate();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to update document status');
      } finally {
        setUpdatingId(null);
      }
    },
    [mutate, updatingId]
  );

  const downloadFile = useCallback(async (doc: DocumentRow) => {
    setDownloadingId(doc.id);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/file`);
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error((json as { error?: string })?.error || 'Failed to download file');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName || `${doc.name}.bin`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to download file');
    } finally {
      setDownloadingId(null);
    }
  }, []);

  const uploadFile = useCallback(
    async (id: string, file: File | undefined) => {
      if (!file) return;
      setUploadingId(id);
      setError(null);
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch(`/api/documents/${encodeURIComponent(id)}/upload`, { method: 'POST', body: fd });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((json as { error?: string })?.error || 'Failed to upload file');
        await mutate();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to upload file');
      } finally {
        setUploadingId(null);
      }
    },
    [mutate]
  );

  return (
    <div>
      <p style={{ fontSize: 13, color: '#64748b', marginTop: 0 }}>
        Paperwork from contract to signature. Attach files and track e-sign status; delivery for
        signature is handled by an external e-sign provider once credentials are connected.
      </p>

      {loadError && (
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
          <button type="button" onClick={() => mutate()} style={smallBtn}>
            Retry
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}
        >
          {error}
        </div>
      )}

      <fieldset style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, marginBottom: 16 }}>
        <legend style={{ fontSize: 12, fontWeight: 600, color: '#475569', padding: '0 6px' }}>New document</legend>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
          <label htmlFor="doc-name" style={{ fontSize: 12, color: '#475569' }}>
            Name
            <input id="doc-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Purchase agreement" style={inputStyle} />
          </label>
          <label htmlFor="doc-kind" style={{ fontSize: 12, color: '#475569' }}>
            Kind
            <select id="doc-kind" value={kind} onChange={(e) => setKind(e.target.value)} style={inputStyle}>
              <option value="contract">Contract</option>
              <option value="disclosure">Disclosure</option>
              <option value="addendum">Addendum</option>
              <option value="other">Other</option>
            </select>
          </label>
        </div>
        <label htmlFor="doc-notes" style={{ fontSize: 12, color: '#475569', display: 'block', marginTop: 8 }}>
          Notes
          <input id="doc-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="optional" style={inputStyle} />
        </label>
        <button type="button" onClick={createDocument} disabled={busy} style={{ ...primaryBtn, opacity: busy ? 0.6 : 1 }}>
          {busy ? 'Adding...' : 'Add document'}
        </button>
      </fieldset>

      {isLoading ? (
        <p style={{ color: '#64748b', fontSize: 13 }}>Loading documents...</p>
      ) : documents.length === 0 ? (
        <p style={{ color: '#64748b', fontSize: 13 }}>
          No documents yet. Add your first contract or disclosure above.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {documents.map((d) => (
            <div key={d.id} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, background: '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 14 }}>{d.name}</strong>
                    <span style={{ fontSize: 11, color: '#475569', background: '#f1f5f9', borderRadius: 999, padding: '2px 8px' }}>
                      {KIND_LABEL[d.kind] || d.kind}
                    </span>
                    <span style={{ fontSize: 11, color: '#fff', background: STATUS_COLOR[d.status] || '#64748b', borderRadius: 999, padding: '2px 8px' }}>
                      {STATUS_LABEL[d.status] || d.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span>Sent {fmtDate(d.sentAt)}</span>
                    <span>Signed {fmtDate(d.signedAt)}</span>
                    <span>Created {fmtDate(d.createdAt)}</span>
                    {d.fileName && (
                      <button
                        type="button"
                        onClick={() => downloadFile(d)}
                        disabled={downloadingId === d.id}
                        title={`Download ${d.fileName}`}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          color: '#2563eb',
                          textDecoration: 'underline',
                          cursor: downloadingId === d.id ? 'wait' : 'pointer',
                          fontSize: 12,
                        }}
                      >
                        {downloadingId === d.id ? 'Downloading...' : `${d.fileName}${d.fileSize ? ` (${fmtSize(d.fileSize)})` : ''}`}
                      </button>
                    )}
                  </div>
                  {(d.property || d.contact || d.transaction) && (
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      {d.property && <span>{d.property.address} </span>}
                      {d.contact && (
                        <span>
                          {d.contact.firstName}
                          {d.contact.lastName ? ` ${d.contact.lastName}` : ''}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {d.status !== 'sent' && d.status !== 'signed' && (
                    <button type="button" disabled={updatingId === d.id} onClick={() => setStatus(d.id, 'sent')} style={smallBtn}>Mark Sent</button>
                  )}
                  {d.status === 'sent' && (
                    <>
                      <button type="button" disabled={updatingId === d.id} onClick={() => setStatus(d.id, 'signed')} style={smallBtn}>Mark Signed</button>
                      <button type="button" disabled={updatingId === d.id} onClick={() => setStatus(d.id, 'declined')} style={smallBtn}>Declined</button>
                    </>
                  )}
                  {d.status !== 'draft' && d.status !== 'signed' && (
                    <button type="button" disabled={updatingId === d.id} onClick={() => setStatus(d.id, 'draft')} style={smallBtn}>Reset</button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputs.current[d.id]?.click()}
                    disabled={uploadingId === d.id}
                    style={smallBtn}
                  >
                    {uploadingId === d.id ? 'Uploading...' : d.fileName ? 'Replace file' : 'Upload'}
                  </button>
                  <input
                    ref={(el) => {
                      fileInputs.current[d.id] = el;
                    }}
                    type="file"
                    aria-label={`Upload file for ${d.name}`}
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      uploadFile(d.id, e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
              {d.notes && (
                <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>{d.notes}</div>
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
