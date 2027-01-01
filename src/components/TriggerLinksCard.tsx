'use client';
// M5 — Trigger links: link list with click counts.
// Create links, see how many clicks each has, copy the tracking URL.

import React, { useState } from 'react';
import useSWR from 'swr';
import { Link2, Plus, Copy, Loader2, Trash2 } from 'lucide-react';
import { withBasePath } from '@/lib/base-path';

interface TriggerLink {
  id: string;
  label: string;
  url: string;
  clickCount: number;
  createdAt: string;
}

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((body as { error?: string })?.error || 'Failed to load trigger links.');
  }
  return body as { links: TriggerLink[] };
};

export default function TriggerLinksCard() {
  const { data, error, isLoading, mutate } = useSWR<{ links: TriggerLink[] }>('/api/links', fetcher);
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch('/api/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label, url }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError((body as { error?: string })?.error || 'Failed to create trigger link.');
        return;
      }
      setLabel('');
      setUrl('');
      mutate();
    } catch {
      setCreateError('Network error while creating trigger link.');
    } finally {
      setCreating(false);
    }
  }

  function trackingUrl(link: TriggerLink): string {
    return withBasePath(`/api/links/${encodeURIComponent(link.id)}/redirect`);
  }

  async function handleDelete(link: TriggerLink) {
    setDeletingId(link.id);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/links/${encodeURIComponent(link.id)}`, { method: 'DELETE' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError((body as { error?: string })?.error || 'Failed to delete trigger link.');
        return;
      }
      setConfirmDeleteId(null);
      mutate();
    } catch {
      setDeleteError('Network error while deleting trigger link.');
    } finally {
      setDeletingId(null);
    }
  }

  async function copyTrackingUrl(link: TriggerLink) {
    setCopyError(null);
    const full = `${window.location.origin}${trackingUrl(link)}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedId(link.id);
      setTimeout(() => setCopiedId((prev) => (prev === link.id ? null : prev)), 2000);
    } catch {
      setCopyError('Unable to copy tracking URL to clipboard.');
    }
  }

  const links = Array.isArray(data?.links) ? data.links : [];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Trigger Links</h2>
        <p className="text-sm text-muted-foreground">
          Trackable links for campaigns. Each click is counted so you know who engaged.
        </p>
      </div>

      <form onSubmit={handleCreate} className="flex flex-wrap sm:flex-nowrap gap-2">
        <input
          placeholder="Label"
          aria-label="Link label"
          required
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="rounded-md border px-3 py-2 text-sm flex-1"
        />
        <input
          placeholder="https://..."
          aria-label="Destination URL"
          required
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="rounded-md border px-3 py-2 text-sm flex-[2]"
        />
        <button
          type="submit"
          disabled={creating}
          className="flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-50"
        >
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Add
        </button>
      </form>

      {createError && (
        <p role="alert" className="text-sm text-red-600">{createError}</p>
      )}
      {copyError && (
        <p role="alert" className="text-sm text-red-600">{copyError}</p>
      )}
      {deleteError && (
        <p role="alert" className="text-sm text-red-600">{deleteError}</p>
      )}

      {isLoading ? (
        <p aria-live="polite" className="text-sm text-muted-foreground py-8 text-center">Loading links...</p>
      ) : error ? (
        <div role="alert" className="text-center py-6 space-y-2">
          <p className="text-sm text-red-600">{(error as Error).message}</p>
          <button
            type="button"
            onClick={() => mutate()}
            className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Retry
          </button>
        </div>
      ) : links.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center">
          No trigger links yet. Create one to start tracking clicks.
        </p>
      ) : (
        <div className="space-y-2">
          {links.map((link) => (
            <div key={link.id} className="flex items-center gap-3 rounded-lg border p-3">
              <Link2 className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{link.label}</div>
                <div className="text-xs text-muted-foreground truncate">{link.url}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-semibold">{link.clickCount}</div>
                <div className="text-xs text-muted-foreground">clicks</div>
              </div>
              <button
                type="button"
                onClick={() => copyTrackingUrl(link)}
                className="p-1.5 rounded hover:bg-muted"
                title="Copy tracking URL"
                aria-label={`Copy tracking URL for ${link.label}`}
              >
                {copiedId === link.id ? (
                  <span className="text-xs text-emerald-600">Copied</span>
                ) : (
                  <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                )}
              </button>
              {confirmDeleteId === link.id ? (
                <div className="flex items-center gap-1 shrink-0" role="group" aria-label={`Confirm deleting ${link.label}`}>
                  <button
                    type="button"
                    onClick={() => void handleDelete(link)}
                    disabled={deletingId === link.id}
                    className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded disabled:opacity-50"
                  >
                    {deletingId === link.id ? 'Deleting…' : 'Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    disabled={deletingId === link.id}
                    className="px-2 py-1 text-xs font-medium text-gray-700 border border-gray-300 bg-white hover:bg-gray-50 rounded disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(link.id)}
                  disabled={deletingId === link.id}
                  className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 disabled:opacity-50"
                  title={`Delete trigger link ${link.label}`}
                  aria-label={`Delete trigger link ${link.label}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
