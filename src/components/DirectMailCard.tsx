'use client';
// M6 — Direct mail: letter/postcard templates + send queue.
// The queue records intent and status; actual postage is gated on an external
// print/mail provider (not executed by this card).

import React, { useState } from 'react';
import useSWR from 'swr';
import { Mail, Plus, Trash2, Loader2 } from 'lucide-react';

interface MailTemplate {
  id: string;
  name: string;
  kind: string;
  subject: string | null;
  body: string;
  createdAt: string;
}

interface MailSend {
  id: string;
  templateId: string;
  recipientName: string;
  recipientAddress: string;
  segmentLabel: string | null;
  status: string;
  queuedAt: string;
  sentAt: string | null;
  template: { id: string; name: string; kind: string; subject: string | null };
}

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(
      typeof body?.error === 'string' && body.error.trim()
        ? body.error
        : 'Failed to load direct mail data.',
    );
  }
  return body;
};

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.error === 'string' && body.error.trim()) return body.error;
  } catch {
    // Non-JSON error response
  }
  return fallback;
}

const STATUS_COLOR: Record<string, string> = {
  queued: '#d97706',
  sent: '#059669',
  failed: '#dc2626',
  canceled: '#64748b',
};

function fmtDate(s: string | null): string {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function DirectMailCard() {
  const { data: tData, error: tErr, mutate: tMutate } = useSWR<{ templates: MailTemplate[] }>(
    '/api/mail/templates',
    fetcher,
  );
  const { data: sData, error: sErr, mutate: sMutate } = useSWR<{ sends: MailSend[] }>(
    '/api/mail/sends',
    fetcher,
  );

  const [name, setName] = useState('');
  const [kind, setKind] = useState('letter');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [creating, setCreating] = useState(false);

  const [sendTemplateId, setSendTemplateId] = useState('');
  const [sendName, setSendName] = useState('');
  const [sendAddress, setSendAddress] = useState('');
  const [sendSegment, setSendSegment] = useState('');
  const [queueing, setQueueing] = useState(false);
  const [updatingSendId, setUpdatingSendId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingTemplateId, setDeletingTemplateId] = useState<string | null>(null);

  const [templateError, setTemplateError] = useState<string | null>(null);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const templates = tData?.templates ?? [];
  const sends = sData?.sends ?? [];

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !body.trim()) return;
    setCreating(true);
    setTemplateError(null);
    try {
      const res = await fetch('/api/mail/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          kind,
          subject: subject.trim() || null,
          body: body.trim(),
        }),
      });
      if (res.ok) {
        setName('');
        setSubject('');
        setBody('');
        tMutate();
      } else {
        setTemplateError(await readError(res, 'Failed to create template.'));
      }
    } catch {
      setTemplateError('Network error while creating template.');
    } finally {
      setCreating(false);
    }
  }

  async function handleQueueSend(e: React.FormEvent) {
    e.preventDefault();
    if (!sendTemplateId || !sendName.trim() || !sendAddress.trim()) return;
    setQueueing(true);
    setQueueError(null);
    try {
      const res = await fetch('/api/mail/sends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: sendTemplateId,
          recipientName: sendName.trim(),
          recipientAddress: sendAddress.trim(),
          segmentLabel: sendSegment.trim() || null,
        }),
      });
      if (res.ok) {
        setSendName('');
        setSendAddress('');
        setSendSegment('');
        sMutate();
      } else {
        setQueueError(await readError(res, 'Failed to queue send.'));
      }
    } catch {
      setQueueError('Network error while queuing send.');
    } finally {
      setQueueing(false);
    }
  }

  async function handleStatus(send: MailSend, status: string) {
    setUpdatingSendId(send.id);
    setStatusError(null);
    try {
      const res = await fetch(`/api/mail/sends/${encodeURIComponent(send.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) sMutate();
      else setStatusError(await readError(res, 'Failed to update send status.'));
    } catch {
      setStatusError('Network error while updating send status.');
    } finally {
      setUpdatingSendId(null);
    }
  }

  async function handleDeleteTemplate(id: string) {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setDeletingTemplateId(id);
    setTemplateError(null);
    try {
      const res = await fetch(`/api/mail/templates/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        setConfirmDeleteId(null);
        tMutate();
      } else {
        setTemplateError(await readError(res, 'Failed to delete template.'));
      }
    } catch {
      setTemplateError('Network error while deleting template.');
    } finally {
      setDeletingTemplateId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Mail className="w-5 h-5" /> Direct Mail
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Letter and postcard templates plus a send queue. Actual postage/printing is handled
          by an external provider once credentials are connected.
        </p>
      </div>

      {/* Templates */}
      <div>
        <h4 className="text-sm font-medium text-muted-foreground mb-2">Templates</h4>
        <form onSubmit={handleCreateTemplate} className="rounded-lg border p-4 space-y-3 mb-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block text-sm">
              <span className="text-muted-foreground">Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Spring market update"
                required
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-muted-foreground">Kind</span>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="letter">Letter</option>
                <option value="postcard">Postcard</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-muted-foreground">Subject / headline</span>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Optional"
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-muted-foreground">Body</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              required
              placeholder="Letter or postcard content…"
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={creating || !name.trim() || !body.trim()}
            title={!name.trim() || !body.trim() ? 'Enter both a template name and body first' : 'Save mail template'}
            className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> {creating ? 'Saving…' : 'Save Template'}
          </button>
          {templateError && (
            <p role="alert" className="text-sm text-red-600">{templateError}</p>
          )}
        </form>

        {tErr ? (
          <div role="alert" className="flex items-center gap-3 text-sm text-red-600">
            <span>{tErr instanceof Error ? tErr.message : 'Failed to load templates.'}</span>
            <button
              type="button"
              onClick={() => tMutate()}
              className="px-2.5 py-1 rounded border border-red-200 text-xs font-medium hover:bg-red-50"
            >
              Retry
            </button>
          </div>
        ) : !tData ? (
          <div className="flex items-center py-4 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading templates…
          </div>
        ) : templates.length === 0 ? (
          <p className="text-sm text-muted-foreground">No templates yet. Create one above to queue mail sends.</p>
        ) : (
          <div className="space-y-2">
            {templates.map((t) => (
              <div key={t.id} className="flex items-start gap-3 rounded-lg border p-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{t.name}</span>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                      {t.kind}
                    </span>
                  </div>
                  {t.subject && <div className="text-xs text-muted-foreground mt-0.5">{t.subject}</div>}
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2 whitespace-pre-wrap">{t.body}</p>
                </div>
                {confirmDeleteId === t.id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={deletingTemplateId === t.id}
                      onClick={() => handleDeleteTemplate(t.id)}
                      className="px-2 py-1 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                    >
                      {deletingTemplateId === t.id ? 'Deleting…' : 'Confirm Delete'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingTemplateId === t.id}
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 rounded border text-xs text-muted-foreground hover:bg-muted disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDeleteTemplate(t.id)}
                    className="p-1.5 text-muted-foreground hover:text-destructive"
                    title="Delete template"
                    aria-label={`Delete template ${t.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Queue a send */}
      <div>
        <h4 className="text-sm font-medium text-muted-foreground mb-2">Queue a Send</h4>
        <form onSubmit={handleQueueSend} className="rounded-lg border p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-muted-foreground">Template</span>
              <select
                value={sendTemplateId}
                onChange={(e) => setSendTemplateId(e.target.value)}
                required
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="">Select a template…</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.kind})</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-muted-foreground">Audience note (optional)</span>
              <input
                value={sendSegment}
                onChange={(e) => setSendSegment(e.target.value)}
                placeholder="e.g. Hot leads"
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-muted-foreground">Recipient name</span>
              <input
                value={sendName}
                onChange={(e) => setSendName(e.target.value)}
                required
                placeholder="Jordan Lee"
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-muted-foreground">Mailing address</span>
              <input
                value={sendAddress}
                onChange={(e) => setSendAddress(e.target.value)}
                required
                placeholder="123 Main St, Detroit, MI 48226"
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={queueing || !sendTemplateId || !sendName.trim() || !sendAddress.trim()}
            title={!sendTemplateId || !sendName.trim() || !sendAddress.trim() ? 'Select a template and enter recipient name and address' : 'Add mail send to queue'}
            className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> {queueing ? 'Queueing…' : 'Add to Queue'}
          </button>
          {queueError && (
            <p role="alert" className="text-sm text-red-600">{queueError}</p>
          )}
        </form>
      </div>

      {/* Send queue */}
      <div>
        <h4 className="text-sm font-medium text-muted-foreground mb-2">Send Queue</h4>
        {statusError && (
          <p role="alert" className="text-sm text-red-600 mb-2">{statusError}</p>
        )}
        {sErr ? (
          <div role="alert" className="flex items-center gap-3 text-sm text-red-600">
            <span>{sErr instanceof Error ? sErr.message : 'Failed to load send queue.'}</span>
            <button
              type="button"
              onClick={() => sMutate()}
              className="px-2.5 py-1 rounded border border-red-200 text-xs font-medium hover:bg-red-50"
            >
              Retry
            </button>
          </div>
        ) : !sData ? (
          <div className="flex items-center py-4 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading queue…
          </div>
        ) : sends.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing queued yet. Add a send above to track it here.</p>
        ) : (
          <div className="space-y-2">
            {sends.map((s) => {
              const color = STATUS_COLOR[s.status] ?? '#64748b';
              const isUpdating = updatingSendId === s.id;
              return (
                <div key={s.id} className="flex items-center gap-3 rounded-lg border p-3 text-sm">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{s.recipientName}</span>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: color + '20', color }}
                      >
                        {s.status}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {s.template?.name ?? 'Template'} ({s.template?.kind ?? 'mail'})
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 truncate">
                      {s.recipientAddress}
                      {s.segmentLabel && <> · {s.segmentLabel}</>}
                      {' · queued '}{fmtDate(s.queuedAt)}
                      {s.sentAt && <> · sent {fmtDate(s.sentAt)}</>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {s.status === 'queued' && (
                      <>
                        <button
                          type="button"
                          disabled={isUpdating}
                          title="Mark this mail send as sent"
                          onClick={() => handleStatus(s, 'sent')}
                          className="px-2.5 py-1 rounded border border-green-300 text-green-700 text-xs hover:bg-green-50 disabled:opacity-50"
                        >
                          Mark Sent
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating}
                          title="Mark this mail send as failed"
                          onClick={() => handleStatus(s, 'failed')}
                          className="px-2.5 py-1 rounded border text-xs text-muted-foreground hover:bg-muted disabled:opacity-50"
                        >
                          Failed
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating}
                          title="Cancel this queued mail send"
                          onClick={() => handleStatus(s, 'canceled')}
                          className="px-2.5 py-1 rounded border text-xs text-muted-foreground hover:bg-muted disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {s.status !== 'queued' && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        title="Move this send back to queued"
                        onClick={() => handleStatus(s, 'queued')}
                        className="px-2.5 py-1 rounded border text-xs text-muted-foreground hover:bg-muted disabled:opacity-50"
                      >
                        Requeue
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
