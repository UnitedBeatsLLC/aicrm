'use client';
// L3 — Offers: negotiation records against properties. List + create + inline
// detail with counter and status tracking.

import React, { useState } from 'react';
import useSWR from 'swr';
import {
  Handshake, Plus, Loader2, ChevronDown, ChevronUp, Trash2,
} from 'lucide-react';

interface OfferProperty {
  id: string;
  address: string;
  city: string;
  state: string;
  listPrice: number | null;
  status: string;
}

interface Offer {
  id: string;
  propertyId: string;
  amount: number;
  terms: string | null;
  status: string;
  counterAmount: number | null;
  counterTerms: string | null;
  offeredAt: string | null;
  createdAt: string;
  property: OfferProperty;
  contact: { id: string; firstName: string; lastName: string | null; email: string | null } | null;
}

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(
      typeof body?.error === 'string' && body.error.trim()
        ? body.error
        : 'Failed to load offers.',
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

const STATUSES = ['pending', 'countered', 'accepted', 'rejected', 'withdrawn'];

const STATUS_COLOR: Record<string, string> = {
  pending: '#d97706',
  countered: '#2563eb',
  accepted: '#059669',
  rejected: '#dc2626',
  withdrawn: '#64748b',
};

function fmtPrice(n: number | null): string {
  if (n == null) return '—';
  return `$${n.toLocaleString('en-US')}`;
}

function fmtDate(s: string | null): string {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

function contactName(c: Offer['contact']): string {
  if (!c) return '—';
  return `${c.firstName} ${c.lastName ?? ''}`.trim() || c.email || '—';
}

function offerRatio(o: Offer): string {
  if (!o.property?.listPrice) return '—';
  return `${Math.round((o.amount / o.property.listPrice) * 100)}% of list`;
}

export default function OffersPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const limit = 20;

  // Create form state
  const [formPropertyId, setFormPropertyId] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formTerms, setFormTerms] = useState('');
  const [formOfferedAt, setFormOfferedAt] = useState('');
  const [formStatus, setFormStatus] = useState('pending');
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Inline edit state
  const [editStatus, setEditStatus] = useState<Record<string, string>>({});
  const [editCounterAmount, setEditCounterAmount] = useState<Record<string, string>>({});
  const [editCounterTerms, setEditCounterTerms] = useState<Record<string, string>>({});

  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (statusFilter) params.set('status', statusFilter);

  const { data, error, isLoading, mutate } = useSWR<{
    offers: Offer[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/offers?${params}`, fetcher);

  const { data: propData, error: propError, mutate: mutateProps } = useSWR<{ properties: OfferProperty[] }>(
    '/api/properties?limit=100',
    fetcher,
  );

  const offers = data?.offers ?? [];
  const pagination = data?.pagination;
  const properties = propData?.properties ?? [];

  const patchOffer = async (id: string, body: Record<string, unknown>): Promise<boolean> => {
    setActionError(null);
    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setActionError(await readError(res, 'Failed to update offer.'));
        return false;
      }
      mutate();
      return true;
    } catch {
      setActionError('Network error while updating offer.');
      return false;
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPropertyId || !formAmount) return;
    setIsSaving(true);
    setActionError(null);
    try {
      const res = await fetch('/api/offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: formPropertyId,
          amount: Number(formAmount),
          terms: formTerms || null,
          status: formStatus,
          offeredAt: formOfferedAt ? new Date(formOfferedAt).toISOString() : null,
        }),
      });
      if (!res.ok) {
        setActionError(await readError(res, 'Failed to create offer.'));
        return;
      }
      setFormPropertyId('');
      setFormAmount('');
      setFormTerms('');
      setFormOfferedAt('');
      setFormStatus('pending');
      setShowCreate(false);
      mutate();
    } catch {
      setActionError('Network error while creating offer.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setDeletingId(id);
    setActionError(null);
    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        setConfirmDeleteId(null);
        mutate();
      } else {
        setActionError(await readError(res, 'Failed to delete offer.'));
      }
    } catch {
      setActionError('Network error while deleting offer.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveDetail = async (o: Offer) => {
    const body: Record<string, unknown> = {};
    const st = editStatus[o.id];
    const ca = editCounterAmount[o.id];
    const ct = editCounterTerms[o.id];
    if (st) body.status = st;
    if (ca !== undefined && ca !== '') {
      const parsedCa = Number(ca);
      if (!Number.isFinite(parsedCa) || parsedCa <= 0) {
        setActionError('Counter amount must be a positive number.');
        return;
      }
      body.counterAmount = parsedCa;
    }
    if (ct !== undefined && ct !== '') body.counterTerms = ct;
    if (Object.keys(body).length === 0) {
      setExpanded(null);
      return;
    }
    const ok = await patchOffer(o.id, body);
    if (ok) setExpanded(null);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Handshake className="w-6 h-6" /> Offers
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Negotiation records against your listings — track terms, counters, and status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((s) => !s)}
          title={showCreate ? 'Close new offer form' : 'Create a new offer'}
          className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus className="w-4 h-4" /> {showCreate ? 'Close Form' : 'New Offer'}
        </button>
      </div>

      {actionError && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-lg border p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-muted-foreground">Property</span>
              <select
                value={formPropertyId}
                onChange={(e) => setFormPropertyId(e.target.value)}
                required
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="">{propError ? 'Failed to load properties' : 'Select a property…'}</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.address}, {p.city}
                  </option>
                ))}
              </select>
              {propError && (
                <span className="mt-1 flex items-center gap-2 text-xs text-red-600">
                  <span>Could not load listings.</span>
                  <button
                    type="button"
                    onClick={() => mutateProps()}
                    className="underline font-medium"
                  >
                    Retry
                  </button>
                </span>
              )}
            </label>
            <label className="block text-sm">
              <span className="text-muted-foreground">Offer amount (USD)</span>
              <input
                type="number"
                min="1"
                step="1000"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                required
                placeholder="425000"
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-muted-foreground">Offered date</span>
              <input
                type="date"
                value={formOfferedAt}
                onChange={(e) => setFormOfferedAt(e.target.value)}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-muted-foreground">Status</span>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value)}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-muted-foreground">Terms / contingencies</span>
            <textarea
              value={formTerms}
              onChange={(e) => setFormTerms(e.target.value)}
              rows={2}
              placeholder="Financing, inspection, appraisal…"
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSaving || !formPropertyId || !formAmount}
              title={!formPropertyId ? 'Select a property first' : !formAmount ? 'Enter an offer amount first' : 'Create offer'}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {isSaving ? 'Saving…' : 'Create Offer'}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-md border px-4 py-2 text-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Status filter */}
      <div className="flex items-center gap-2">
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {pagination && (
          <span className="text-xs text-muted-foreground">
            {pagination.total} offer{pagination.total === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading offers…
        </div>
      ) : error ? (
        <div role="alert" className="py-8 text-center space-y-2">
          <p className="text-sm text-red-600">
            {error instanceof Error ? error.message : 'Failed to load offers.'}
          </p>
          <button
            type="button"
            onClick={() => mutate()}
            className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            Retry
          </button>
        </div>
      ) : offers.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center">
          No offers yet. Create one to start tracking a negotiation.
        </p>
      ) : (
        <div className="space-y-2">
          {offers.map((o) => {
            const open = expanded === o.id;
            const color = STATUS_COLOR[o.status] ?? '#64748b';
            return (
              <div key={o.id} className="rounded-lg border">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => {
                    setExpanded(open ? null : o.id);
                    setEditStatus((p) => ({ ...p, [o.id]: o.status }));
                    setEditCounterAmount((p) => ({ ...p, [o.id]: o.counterAmount != null ? String(o.counterAmount) : '' }));
                    setEditCounterTerms((p) => ({ ...p, [o.id]: o.counterTerms ?? '' }));
                  }}
                  className="w-full text-left flex items-center gap-4 p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{o.property?.address ?? 'Property'}</span>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: color + '20', color }}
                      >
                        {o.status}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {o.property ? `${o.property.city}, ${o.property.state}` : 'Listing unavailable'} · {contactName(o.contact)}
                      {o.offeredAt && <> · offered {fmtDate(o.offeredAt)}</>}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold">{fmtPrice(o.amount)}</div>
                    <div className="text-xs text-muted-foreground">{offerRatio(o)}</div>
                  </div>
                  {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                </button>

                {open && (
                  <div className="border-t p-4 space-y-3 text-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <div className="text-xs text-muted-foreground">List price</div>
                        <div className="font-medium">{fmtPrice(o.property?.listPrice ?? null)}</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Offer amount</div>
                        <div className="font-medium">{fmtPrice(o.amount)}</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Contact</div>
                        <div className="font-medium">{contactName(o.contact)}</div>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Terms</div>
                      <p className="whitespace-pre-wrap text-muted-foreground">
                        {o.terms || 'No terms recorded.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="block">
                        <span className="text-xs text-muted-foreground">Status</span>
                        <select
                          value={editStatus[o.id] ?? o.status}
                          onChange={(e) => setEditStatus((p) => ({ ...p, [o.id]: e.target.value }))}
                          className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-xs text-muted-foreground">Counter amount</span>
                        <input
                          type="number"
                          step="1000"
                          value={editCounterAmount[o.id] ?? ''}
                          onChange={(e) => setEditCounterAmount((p) => ({ ...p, [o.id]: e.target.value }))}
                          placeholder="—"
                          className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs text-muted-foreground">Counter terms</span>
                        <input
                          type="text"
                          value={editCounterTerms[o.id] ?? ''}
                          onChange={(e) => setEditCounterTerms((p) => ({ ...p, [o.id]: e.target.value }))}
                          placeholder="—"
                          className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm"
                        />
                      </label>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSaveDetail(o)}
                        title="Save changes to this offer"
                        className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                      >
                        Save
                      </button>
                      {confirmDeleteId === o.id ? (
                        <>
                          <button
                            type="button"
                            disabled={deletingId === o.id}
                            onClick={() => handleDelete(o.id)}
                            className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {deletingId === o.id ? 'Deleting…' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === o.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-md border px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDelete(o.id)}
                          title="Delete this offer"
                          className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            title={page <= 1 ? 'Already on the first page' : 'Go to previous page'}
            className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
          >
            Prev
          </button>
          <span className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            title={page >= pagination.totalPages ? 'Already on the last page' : 'Go to next page'}
            className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
