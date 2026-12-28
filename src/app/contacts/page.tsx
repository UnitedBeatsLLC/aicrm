'use client';
// AICRM contacts list page — main entry to the contacts module.
// The detail view lives at /contacts/[id]. This page lists all contacts with
// search, quick-create, and navigation to detail.

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import {
  Users, Plus, Search, Phone, Mail, MapPin, Tag, ArrowRight, Loader2,
} from 'lucide-react';
import LeadScoreBadge from '@/components/LeadScoreBadge';
import type { LeadScoreResult } from '@/lib/scoring/lead-score';
import SavedViewTabs from '@/components/SavedViewTabs';
import {
  criteriaToQuery,
  type SavedView,
  type SegmentCriteria,
} from '@/lib/segments/criteria';

interface ContactRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  tags: string | string[];
  isLead: boolean;
  /** C6 — contact role: buyer | seller | renter | investor. */
  role?: string | null;
  /** C6 — pipeline stage used for the status dot. */
  stage?: string;
  createdAt: string;
  /** C10 — computed by the API via lib/scoring/lead-score. */
  leadScore?: LeadScoreResult | null;
}

/** C6 — role chip colors. */
const ROLE_CHIP_COLOR: Record<string, string> = {
  buyer: 'bg-emerald-500/10 text-emerald-600',
  seller: 'bg-violet-500/10 text-violet-600',
  renter: 'bg-amber-500/10 text-amber-600',
  investor: 'bg-sky-500/10 text-sky-600',
};

/** C6 — status dot color from pipeline stage. */
function statusDotColor(stage: string): string {
  const s = stage.toLowerCase();
  if (s.includes('hot') || s.includes('closed')) return '#22c55e'; // green
  if (s.includes('nurtur')) return '#f59e0b'; // amber
  if (s.includes('new')) return '#3b82f6'; // blue
  return '#94a3b8'; // slate
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());

/** Build the /api/contacts URL for a saved-view criteria. */
function contactsUrl(criteria: SegmentCriteria): string {
  const q = criteriaToQuery(criteria);
  if (!q) return '/api/contacts';
  const params = new URLSearchParams();
  if (q.stage) params.set('stage', q.stage);
  if (q.tag) params.set('tag', q.tag);
  if (q.owner) params.set('owner', q.owner);
  if (q.priority) params.set('priority', q.priority);
  if (q.search) params.set('search', q.search);
  const s = params.toString();
  return s ? `/api/contacts?${s}` : '/api/contacts';
}

export default function ContactsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '' });
  const [creating, setCreating] = useState(false);
  // C1 — active saved view. Default is the built-in "All" tab.
  const [activeView, setActiveView] = useState<SavedView>({
    id: 'all',
    name: 'All',
    criteria: {},
    builtin: true,
  });

  // API responds {contacts:[…]} (older builds sent a bare array) — normalize at
  // the fetcher so useSWR cache + mutate always hold ContactRow[]. The shape
  // mismatch crashed `data.filter` (caught by the Dec-4 demo rehearsal).
  // The key carries the saved-view query so switching tabs refetches server-side.
  const { data, error, mutate } = useSWR<ContactRow[]>(
    contactsUrl(activeView.criteria),
    (url: string) =>
      fetcher(url).then((d: unknown) => (Array.isArray(d) ? d : ((d as { contacts?: ContactRow[] })?.contacts ?? [])))
  );

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.toLowerCase();
    return data.filter((c) =>
      `${c.firstName} ${c.lastName} ${c.email ?? ''} ${c.phone ?? ''} ${c.city ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [data, search]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setShowCreate(false);
        setForm({ firstName: '', lastName: '', email: '', phone: '' });
        mutate();
      }
    } finally {
      setCreating(false);
    }
  }

  // Runtime tags vary in shape: plain strings, JSON-encoded strings, or objects —
  // including join rows {contactId, tagId, tag: {name:…}}. Normalize to display
  // names: object tags used to hit `key={t}` as "[object Object]" and render raw
  // JSON blobs (caught by the Dec-4 demo rehearsal).
  function parseTags(tags: unknown): string[] {
    let v: unknown = tags;
    if (typeof v === 'string') {
      try { v = JSON.parse(v); } catch { v = v ? [v] : []; }
    }
    if (!Array.isArray(v)) return [];
    return v
      .map((t) => {
        if (typeof t === 'string') return t;
        const o = t as { name?: string; tag?: { name?: string } };
        return o?.name ?? o?.tag?.name ?? JSON.stringify(t);
      })
      .filter(Boolean);
  }

  return (
    <div className="p-6 max-w-5xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Users className="w-6 h-6 text-primary" />
          Contacts
          {data && <span className="text-sm font-normal text-muted-foreground ml-2">({filtered.length})</span>}
        </h1>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90"
        >
          <Plus className="w-4 h-4" /> New Contact
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="mb-4 rounded-lg border p-4 grid grid-cols-2 gap-3">
          <input
            placeholder="First name *"
            required
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            className="rounded-md border px-3 py-2 text-sm"
          />
          <input
            placeholder="Last name *"
            required
            value={form.lastName}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            className="rounded-md border px-3 py-2 text-sm"
          />
          <input
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-md border px-3 py-2 text-sm"
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="rounded-md border px-3 py-2 text-sm"
          />
          <div className="col-span-2 flex gap-2">
            <button
              type="submit"
              disabled={creating}
              className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-50"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create'}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-md text-sm border hover:bg-muted"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* C1 — saved-view tabs. Switching refetches /api/contacts with the view's
          criteria (server-side). "+ Add View" saves the current slice. */}
      <SavedViewTabs
        className="mb-3"
        activeId={activeView.id}
        currentSearch={search}
        onSelect={(v) => {
          setActiveView(v);
          // A saved view carries its own search slice; surface it in the box so
          // the user sees why the list narrowed.
          if (v.criteria.search != null) setSearch(v.criteria.search);
          else if (activeView.criteria.search != null) setSearch('');
        }}
      />

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          placeholder="Search contacts by name, email, phone, or city..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-3 py-2 rounded-md border text-sm"
        />
      </div>

      {error && <p className="text-sm text-destructive">Failed to load contacts.</p>}
      {!data && !error && (
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading contacts...
        </div>
      )}

      {filtered.length === 0 && data && (
        <p className="text-sm text-muted-foreground py-8 text-center">
          No contacts found. Add one with <strong>New Contact</strong> to start your list.
        </p>
      )}

      <div className="divide-y rounded-lg border">
        {filtered.map((c) => (
          <div
            key={c.id}
            onClick={() => router.push(`/contacts/${c.id}`)}
            className="flex items-center gap-4 p-4 hover:bg-muted/50 cursor-pointer transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
              {c.firstName[0]}{c.lastName[0]}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium">{c.firstName} {c.lastName}</span>
                {c.role && (
                  <span className={`text-xs px-1.5 py-0.5 rounded ${ROLE_CHIP_COLOR[c.role] ?? 'bg-muted text-muted-foreground'}`}>
                    {c.role.charAt(0).toUpperCase() + c.role.slice(1)}
                  </span>
                )}
                {c.isLead && (
                  <span className="text-xs bg-blue-500/10 text-blue-500 px-1.5 py-0.5 rounded">Lead</span>
                )}
                {c.stage && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    title={c.stage}
                    style={{ backgroundColor: statusDotColor(c.stage) }}
                  />
                )}
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                {c.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {c.email}</span>}
                {c.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {c.phone}</span>}
                {c.city && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {c.city}, {c.state}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {c.isLead && (
                <LeadScoreBadge leadScore={c.leadScore} />
              )}
              {parseTags(c.tags).slice(0, 2).map((t) => (
                <span key={t} className="text-xs bg-muted px-1.5 py-0.5 rounded flex items-center gap-0.5">
                  <Tag className="w-2.5 h-2.5" /> {t}
                </span>
              ))}
              <ArrowRight className="w-4 h-4 text-muted-foreground" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
