'use client';
// M5 — Trigger links: link list with click counts.
// Create links, see how many clicks each has, copy the tracking URL.

import React, { useState } from 'react';
import useSWR from 'swr';
import { Link2, Plus, Copy, Loader2 } from 'lucide-react';

interface TriggerLink {
  id: string;
  label: string;
  url: string;
  clickCount: number;
  createdAt: string;
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function TriggerLinksCard() {
  const { data, error, mutate } = useSWR<{ links: TriggerLink[] }>('/api/links', fetcher);
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label, url }),
      });
      if (res.ok) {
        setLabel('');
        setUrl('');
        mutate();
      }
    } finally {
      setCreating(false);
    }
  }

  function trackingUrl(link: TriggerLink): string {
    return `/api/links/${link.id}/redirect`;
  }

  function copyTrackingUrl(link: TriggerLink) {
    const full = `${window.location.origin}${trackingUrl(link)}`;
    navigator.clipboard.writeText(full);
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const links = data?.links ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Trigger Links</h2>
        <p className="text-sm text-muted-foreground">
          Trackable links for campaigns. Each click is counted so you know who engaged.
        </p>
      </div>

      <form onSubmit={handleCreate} className="flex gap-2">
        <input
          placeholder="Label"
          required
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="rounded-md border px-3 py-2 text-sm flex-1"
        />
        <input
          placeholder="https://..."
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

      {error && <p className="text-sm text-red-500">Failed to load links.</p>}

      {links.length === 0 && !error ? (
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
                onClick={() => copyTrackingUrl(link)}
                className="p-1.5 rounded hover:bg-muted"
                title="Copy tracking URL"
              >
                {copiedId === link.id ? (
                  <span className="text-xs text-emerald-600">Copied</span>
                ) : (
                  <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
