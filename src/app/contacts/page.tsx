'use client';
// AICRM contacts list page — main entry to the contacts module.
// The detail view lives at /contacts/[id]. This page lists all contacts with
// search, saved views, quick-create, and navigation to detail.

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import {
  Users, Plus, Search, Phone, Mail, Tag, ArrowRight, Loader2, AlertCircle, RefreshCw,
} from 'lucide-react';
import LeadScoreBadge from '@/components/LeadScoreBadge';
import type { LeadScoreResult } from '@/lib/scoring/lead-score';
import SavedViewTabs from '@/components/SavedViewTabs';
import {
  criteriaToQuery,
  type SavedView,
} from '@/lib/segments/criteria';

interface ContactLeadSummary {
  id: string;
  status: string;
  stage?: { id?: string; name: string; color: string | null } | null;
}

interface ContactTagJoin {
  tag?: { name: string; color?: string | null } | null;
  name?: string;
}

interface ContactRow {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  source?: string | null;
  tags?: ContactTagJoin[] | string | string[] | null;
  isLead?: boolean;
  role?: string | null;
  stage?: string | null;
  lead?: ContactLeadSummary | null;
  leads?: ContactLeadSummary[];
  createdAt: string;
  leadScore?: LeadScoreResult | null;
}

const ROLE_CHIP_COLOR: Record<string, string> = {
  buyer: 'bg-emerald-500/10 text-emerald-600',
  seller: 'bg-violet-500/10 text-violet-600',
  renter: 'bg-amber-500/10 text-amber-600',
  investor: 'bg-sky-500/10 text-sky-600',
};

function statusDotColor(stage: string): string {
  const s = stage.toLowerCase();
  if (s.includes('hot') || s.includes('closed')) return '#22c55e'; // green
  if (s.includes('nurtur') || s.includes('offer') || s.includes('negotiation')) return '#f59e0b'; // amber
  if (s.includes('new') || s.includes('active')) return '#3b82f6'; // blue
  return '#94a3b8'; // slate
}

async function readError(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  return (body && typeof body.error === 'string' && body.error) || fallback;
}

const fetcher = async (url: string): Promise<ContactRow[]> => {
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      (body && typeof body.error === 'string' && body.error) ||
        `Failed to load contacts (${res.status})`
    );
  }
  if (Array.isArray(body)) return body as ContactRow[];
  if (body && Array.isArray((body as { contacts?: unknown }).contacts)) {
    return (body as { contacts: ContactRow[] }).contacts;
  }
  throw new Error('Unexpected contacts response from server');
};

function parseTags(tags: unknown): string[] {
  const v: unknown = tags;
  if (typeof v === 'string') {
    const trimmed = v.trim();
    return trimmed ? [trimmed] : [];
  }
  if (!Array.isArray(v)) return [];
  return v
    .map((t) => {
      if (typeof t === 'string') return t.trim();
      const o = t as ContactTagJoin | null;
      return o?.tag?.name ?? o?.name ?? '';
    })
    .filter((s): s is string => typeof s === 'string' && s.trim() !== '');
}

function getDisplayName(c: Pick<ContactRow, 'firstName' | 'lastName'>): string {
  return [c.firstName, c.lastName].filter(Boolean).join(' ') || 'Unnamed contact';
}

function getInitials(c: Pick<ContactRow, 'firstName' | 'lastName'>): string {
  const first = (c.firstName || '?').trim();
  const last = (c.lastName || '').trim();
  return `${first[0] || '?'}${last[0] || ''}`.toUpperCase();
}

function getEffectiveStage(c: ContactRow): string | null {
  const primaryLead = c.lead ?? c.leads?.[0] ?? null;
  return primaryLead?.stage?.name?.trim() || c.stage?.trim() || primaryLead?.status?.trim() || null;
}

export default function ContactsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    isLead: false,
  });
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // C1 — active saved view. Default is the built-in "All" tab.
  const [activeView, setActiveView] = useState<SavedView>({
    id: 'all',
    name: 'All',
    criteria: {},
    builtin: true,
  });

  const resolvedQuery = useMemo(() => {
    const q = criteriaToQuery(activeView.criteria);
    if (q === null) return null;
    const params = new URLSearchParams();
    if (q.stage) params.set('stage', q.stage);
    if (q.tag) params.set('tag', q.tag);
    if (q.owner) params.set('owner', q.owner);
    if (q.priority) params.set('priority', q.priority);
    if (q.search) params.set('search', q.search);
    const s = params.toString();
    return s ? `/api/contacts?${s}` : '/api/contacts';
  }, [activeView.criteria]);

  const { data, error, isLoading, mutate } = useSWR<ContactRow[]>(
    resolvedQuery,
    fetcher
  );

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter((c) =>
      `${c.firstName} ${c.lastName ?? ''} ${c.email ?? ''} ${c.phone ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [data, search]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    if (!form.firstName.trim()) {
      setFormError('First name is required.');
      return;
    }
    setCreating(true);
    setFormError(null);
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim() || null,
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          isLead: form.isLead,
        }),
      });
      if (!res.ok) {
        setFormError(await readError(res, `Failed to create contact (${res.status})`));
        return;
      }
      setShowCreate(false);
      setForm({ firstName: '', lastName: '', email: '', phone: '', isLead: false });
      await mutate();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Network error while creating contact');
    } finally {
      setCreating(false);
    }
  }

  const hasActiveFilters = Boolean(search.trim() || activeView.id !== 'all');
  const loadError =
    resolvedQuery === null
      ? 'This saved view requires an assigned agent profile.'
      : error instanceof Error
        ? error.message
        : error
          ? 'Failed to load contacts.'
          : null;

  return (
    <div className="p-6 max-w-5xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Users className="w-6 h-6 text-primary" />
          Contacts
          {data && <span className="text-sm font-normal text-muted-foreground ml-2">({filtered.length})</span>}
        </h1>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowCreate((prev) => !prev);
          }}
          aria-expanded={showCreate}
          aria-controls="new-contact-form"
          title="Toggle new contact form"
          className="flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90"
        >
          <Plus className="w-4 h-4" /> New Contact
        </button>
      </div>

      {showCreate && (
        <form
          id="new-contact-form"
          onSubmit={handleCreate}
          className="mb-4 rounded-lg border p-4 space-y-3"
        >
          {formError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              placeholder="First name *"
              aria-label="First name"
              required
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              className="rounded-md border px-3 py-2 text-sm"
            />
            <input
              placeholder="Last name (optional)"
              aria-label="Last name"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              className="rounded-md border px-3 py-2 text-sm"
            />
            <input
              placeholder="Email"
              aria-label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-md border px-3 py-2 text-sm"
            />
            <input
              placeholder="Phone"
              aria-label="Phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={form.isLead}
              onChange={(e) => setForm({ ...form, isLead: e.target.checked })}
              className="rounded border"
            />
            Add to pipeline as a lead
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={creating}
              title={creating ? 'Creating contact...' : 'Create contact'}
              className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-50"
            >
              {creating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Creating...
                </>
              ) : (
                'Create'
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setFormError(null);
              }}
              title="Cancel creating contact"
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
          if (v.criteria.search != null) setSearch(v.criteria.search);
          else if (activeView.criteria.search != null) setSearch('');
        }}
      />

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          aria-label="Search contacts"
          placeholder="Search contacts by name, email, or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-3 py-2 rounded-md border text-sm"
        />
      </div>

      {loadError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          {resolvedQuery !== null && (
            <button
              type="button"
              onClick={() => mutate()}
              title="Retry loading contacts"
              className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          )}
        </div>
      )}

      {isLoading && !data && !loadError && (
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading contacts...
        </div>
      )}

      {filtered.length === 0 && data && !loadError && (
        <div className="text-sm text-muted-foreground py-8 text-center space-y-2">
          <p>
            {hasActiveFilters
              ? 'No contacts match your current search or saved view.'
              : 'No contacts yet. Click New Contact to add your first contact.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveView({ id: 'all', name: 'All', criteria: {}, builtin: true });
              }}
              title="Reset search and saved view filters"
              className="text-xs font-medium text-primary hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      <div className="divide-y rounded-lg border">
        {filtered.map((c) => {
          const displayName = getDisplayName(c);
          const effectiveStage = getEffectiveStage(c);
          const tagNames = parseTags(c.tags);
          return (
            <div
              key={c.id}
              role="link"
              tabIndex={0}
              onClick={() => router.push(`/contacts/${encodeURIComponent(c.id)}`)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  router.push(`/contacts/${encodeURIComponent(c.id)}`);
                }
              }}
              aria-label={`Open ${displayName}`}
              className="flex items-center gap-4 p-4 hover:bg-muted/50 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                {getInitials(c)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link
                    href={`/contacts/${encodeURIComponent(c.id)}`}
                    onClick={(e) => e.stopPropagation()}
                    className="font-medium hover:underline"
                  >
                    {displayName}
                  </Link>
                  {c.role && (
                    <span className={`text-xs px-1.5 py-0.5 rounded ${ROLE_CHIP_COLOR[c.role] ?? 'bg-muted text-muted-foreground'}`}>
                      {c.role.charAt(0).toUpperCase() + c.role.slice(1)}
                    </span>
                  )}
                  {c.isLead && (
                    <span className="text-xs bg-blue-500/10 text-blue-600 px-1.5 py-0.5 rounded">Lead</span>
                  )}
                  {effectiveStage && (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        title={`Stage: ${effectiveStage}`}
                        aria-label={`Stage: ${effectiveStage}`}
                        style={{ backgroundColor: statusDotColor(effectiveStage) }}
                      />
                      {effectiveStage}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                  {c.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {c.email}
                    </span>
                  )}
                  {c.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {c.phone}
                    </span>
                  )}
                  {c.source && <span>via {c.source}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {c.isLead && <LeadScoreBadge leadScore={c.leadScore} />}
                {tagNames.slice(0, 2).map((t, idx) => (
                  <span
                    key={`${t}-${idx}`}
                    className="text-xs bg-muted px-1.5 py-0.5 rounded flex items-center gap-0.5"
                  >
                    <Tag className="w-2.5 h-2.5" /> {t}
                  </span>
                ))}
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
