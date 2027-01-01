'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import useSWR from 'swr';
import {
  ArrowLeft, Phone, Mail, MapPin, Tag, Calendar, Clock,
  Pencil, Plus, MessageSquare,
} from 'lucide-react';
import LeadScoreBadge from '@/components/LeadScoreBadge';

interface ContactDetail {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  phone2?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  source: string | null;
  tags: Array<{ tag?: { name: string; color?: string | null } | null; name?: string }> | string | string[] | null;
  notes?: string | null;
  isLead: boolean;
  createdAt: string;
  lead?: {
    id: string;
    status: string;
    score: number;
    budgetMin: number | null;
    budgetMax: number | null;
    propertyType: string | null;
    timeline: string | null;
    preApproved: boolean;
    lastContacted: string | null;
    nextFollowUp: string | null;
    updatedAt: string;
    stage?: { id: string; name: string; color: string | null } | null;
    pipeline?: { id: string; name: string } | null;
  } | null;
  activities: { id: string; type: string; description: string; createdAt: string }[];
  communications: { id: string; channel: string; direction: string; body: string; sentAt: string }[];
}

// SWR's naive fetcher handed a 404 body (e.g. `{error: "Contact not found"}`) to
// the component as if it were a ContactDetail, so the render crashed on
// `data.firstName[0]`. Throwing on non-2xx turns that into `error`, which is what
// the not-found branch below keys on.
const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => null);
  if (!r.ok) {
    throw new Error(body?.error || `Request failed (${r.status})`);
  }
  // Schema relation is `leads Lead[]` (0..1 — Lead.contactId is @unique). This
  // page's contract is the singular `lead`; without the remap the whole Lead
  // panel silently disappeared (data.lead was always undefined).
  if (body && typeof body === 'object') {
    const b = body as { lead?: unknown; leads?: unknown[] };
    if (!b.lead && Array.isArray(b.leads) && b.leads.length > 0) {
      return { ...body, lead: b.leads[0] };
    }
  }
  return body;
};

const STATUS_COLORS: Record<string, string> = {
  new: 'bg-gray-100 text-gray-700',
  active: 'bg-blue-100 text-blue-700',
  hot: 'bg-red-100 text-red-700',
  cold: 'bg-slate-100 text-slate-700',
  closed_won: 'bg-green-100 text-green-700',
  closed_lost: 'bg-amber-100 text-amber-700',
};

export default function ContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, isLoading, mutate } = useSWR<ContactDetail>(
    id ? `/api/contacts/${id}` : null,
    fetcher
  );
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', phone: '', notes: '',
  });
  const [newActivity, setNewActivity] = useState('');
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  // Loading takes priority over not-found: while the first fetch is in flight there
  // is neither data nor an error yet, and that must render a spinner — not a
  // premature "Contact not found".
  if (isLoading && !data) {
    return (
      <div className="p-8 text-center text-gray-400">Loading contact...</div>
    );
  }

  // NOT-FOUND / ERROR PATH. A deleted, mistyped or never-existed id used to leave
  // this page on "Loading contact..." and then throw an uncaught
  // `TypeError: Cannot read properties of undefined (reading '0')` from the avatar
  // initials. Render a real not-found state instead of a white page.
  //
  // The bare `!data` arm is load-bearing for types as well as runtime: it is what
  // narrows `data` to non-undefined for the rest of this component. A compound like
  // `(!isLoading && !data)` does NOT narrow, and TypeScript then (correctly) reports
  // every later `data.x` as possibly-undefined — which is exactly how this looked
  // the first time it was written.
  if (error || !data) {
    return (
      <div className="max-w-5xl mx-auto p-6 space-y-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            title="Go back"
            className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <Link
            href="/contacts"
            className="text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            All Contacts
          </Link>
        </div>
        <div className="bg-surface rounded-xl border border-gray-200 p-10 text-center">
          <h1 className="text-xl font-semibold text-gray-900">Contact not found</h1>
          <p className="mt-2 text-sm text-gray-500">
            {error?.message ||
              'This contact does not exist, may have been deleted, or the link is wrong.'}
          </p>
          <p className="mt-1 text-xs text-gray-400">No changes were made.</p>
        </div>
      </div>
    );
  }

  const tags: string[] = (() => {
    const raw = data.tags;
    if (!raw) return [];
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed)
          ? parsed
              .map((t) => (typeof t === 'string' ? t : t?.tag?.name ?? t?.name ?? ''))
              .filter((s): s is string => typeof s === 'string' && s.trim() !== '')
          : [];
      } catch {
        return raw.trim() ? [raw.trim()] : [];
      }
    }
    if (Array.isArray(raw)) {
      return raw
        .map((t) => (typeof t === 'string' ? t : t?.tag?.name ?? t?.name ?? ''))
        .filter((s): s is string => typeof s === 'string' && s.trim() !== '');
    }
    return [];
  })();

  const handleStartEdit = () => {
    setMutationError(null);
    setForm({
      firstName: data.firstName,
      lastName: data.lastName ?? '',
      email: data.email || '',
      phone: data.phone || '',
      notes: data.notes || '',
    });
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.firstName.trim()) {
      setMutationError('First name is required');
      return;
    }
    setSaving(true);
    setMutationError(null);
    try {
      const res = await fetch(`/api/contacts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim() || null,
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          notes: form.notes.trim(),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setMutationError((body && typeof body.error === 'string' && body.error) || `Failed to update contact (${res.status})`);
        return;
      }
      setEditing(false);
      await mutate();
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Network error while updating contact');
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newActivity.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    setMutationError(null);
    try {
      const res = await fetch(`/api/contacts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: trimmed }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setMutationError((body && typeof body.error === 'string' && body.error) || `Failed to add note (${res.status})`);
        return;
      }
      setNewActivity('');
      await mutate();
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Network error while adding note');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (status: string) => {
    if (!data.lead || updatingStatus) return;
    setUpdatingStatus(status);
    setMutationError(null);
    try {
      const res = await fetch(`/api/leads/${encodeURIComponent(data.lead.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setMutationError((body && typeof body.error === 'string' && body.error) || `Failed to update lead status (${res.status})`);
        return;
      }
      await mutate();
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Network error while updating lead status');
    } finally {
      setUpdatingStatus(null);
    }
  };

  const activities = Array.isArray(data.activities) ? data.activities : [];
  const communications = Array.isArray(data.communications) ? data.communications : [];

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => router.back()}
          title="Go back"
          className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <Link
          href="/contacts"
          className="text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          All Contacts
        </Link>
      </div>

      {mutationError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {mutationError}
        </div>
      )}

      {/* Header */}
      <div className="bg-surface rounded-xl border border-gray-200 p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center">
              <span className="text-xl font-bold text-blue-700">
                {(data.firstName || '?')[0]}{(data.lastName || '')[0]}
              </span>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {[data.firstName, data.lastName].filter(Boolean).join(' ')}
              </h1>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {data.isLead && data.lead ? (
                  <>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[data.lead.status] || STATUS_COLORS.new}`}>
                      {data.lead.status.replace(/_/g, ' ')}
                    </span>
                    {data.lead.stage && (
                      <span
                        className="px-2 py-0.5 rounded-full text-xs font-medium"
                        style={{
                          backgroundColor: (data.lead.stage.color || '#2563eb') + '20',
                          color: data.lead.stage.color || '#2563eb',
                        }}
                      >
                        {data.lead.stage.name}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-600">Contact</span>
                )}
                {data.source && (
                  <span className="text-xs text-gray-400">via {data.source}</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartEdit}
            title="Edit contact details"
            className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
          >
            <Pencil className="w-4 h-4" /> Edit
          </button>
        </div>

        {/* Quick status actions */}
        {data.lead && (
          <div className="mt-4 flex gap-2 flex-wrap">
            {['new', 'active', 'hot', 'cold', 'closed_won', 'closed_lost'].map((s) => (
              <button
                key={s}
                type="button"
                disabled={updatingStatus !== null}
                onClick={() => handleUpdateStatus(s)}
                title={`Set lead status to ${s.replace(/_/g, ' ')}`}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition disabled:opacity-60 ${
                  data.lead?.status === s
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {updatingStatus === s ? 'Saving...' : s.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Edit form */}
      {editing && (
        <div className="bg-surface rounded-xl border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-900 mb-3">Edit Contact</h2>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="First Name"
                aria-label="First Name"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <input
                type="text"
                placeholder="Last Name (optional)"
                aria-label="Last Name"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                aria-label="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <input
                type="tel"
                placeholder="Phone"
                aria-label="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <textarea
              placeholder="Add a note (saved to Activity)"
              aria-label="Add a note"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              rows={3}
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setEditing(false)}
                title="Cancel editing"
                className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                title={saving ? 'Saving changes...' : 'Save contact changes'}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column: details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact info */}
          <div className="bg-surface rounded-xl border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4">Contact Information</h2>
            <div className="space-y-3">
              {data.email && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <a href={`mailto:${encodeURIComponent(data.email)}`} className="hover:text-blue-600">{data.email}</a>
                </div>
              )}
              {data.phone && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Phone className="w-4 h-4 text-gray-400" />
                  <a href={`tel:${data.phone.replace(/[^+\d]/g, '')}`} className="hover:text-blue-600">{data.phone}</a>
                </div>
              )}
              {(data.address || data.city) && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <MapPin className="w-4 h-4 text-gray-400" />
                  {[data.address, data.city, data.state, data.zip].filter(Boolean).join(', ')}
                </div>
              )}
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Calendar className="w-4 h-4 text-gray-400" />
                Created {new Date(data.createdAt).toLocaleDateString()}
              </div>
              {tags.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <Tag className="w-4 h-4 text-gray-400" />
                  {tags.map((tag, i) => (
                    <span key={i} className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Lead details */}
          {data.lead && (
            <div className="bg-surface rounded-xl border border-gray-200 p-6">
              <h2 className="font-semibold text-gray-900 mb-4">Lead Details</h2>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-400 text-xs">Budget</p>
                  <p className="text-gray-900 font-medium">
                    {data.lead.budgetMin || data.lead.budgetMax
                      ? `${data.lead.budgetMin ? '$' + data.lead.budgetMin.toLocaleString() : ''}${data.lead.budgetMin && data.lead.budgetMax ? ' – ' : ''}${data.lead.budgetMax ? '$' + data.lead.budgetMax.toLocaleString() : ''}`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400 text-xs">Property Type</p>
                  <p className="text-gray-900 font-medium">{data.lead.propertyType || '—'}</p>
                </div>
                <div>
                  <p className="text-gray-400 text-xs">Timeline</p>
                  <p className="text-gray-900 font-medium">{data.lead.timeline || '—'}</p>
                </div>
                <div>
                  <p className="text-gray-400 text-xs">Lead Score</p>
                  <div className="mt-1">
                    <LeadScoreBadge
                      lead={{
                        status: data.lead.status,
                        timeline: data.lead.timeline,
                        preApproved: data.lead.preApproved,
                        budgetMax: data.lead.budgetMax,
                        lastContacted: data.lead.lastContacted,
                        nextFollowUp: data.lead.nextFollowUp,
                        updatedAt: data.lead.updatedAt,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Activity timeline */}
          <div className="bg-surface rounded-xl border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4">Activity</h2>
            <form onSubmit={handleAddNote} className="flex gap-2 mb-4">
              <input
                type="text"
                aria-label="New activity note"
                placeholder="Add a note..."
                value={newActivity}
                onChange={(e) => setNewActivity(e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <button
                type="submit"
                disabled={!newActivity.trim() || saving}
                title={!newActivity.trim() ? 'Type a note above, then click to save' : saving ? 'Saving note...' : 'Add activity note'}
                aria-label="Add activity note"
                className="px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
            <div className="space-y-3">
              {activities.length === 0 ? (
                <p className="text-sm text-gray-400">
                  No activity yet. Use the note box above to log the first touchpoint.
                </p>
              ) : (
                activities.map((activity) => (
                  <div key={activity.id} className="flex gap-3">
                    <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <Clock className="w-4 h-4 text-gray-400" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-800">{activity.description}</p>
                      <p className="text-xs text-gray-400">
                        {activity.type} · {new Date(activity.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right column: communications */}
        <div className="space-y-6">
          <div className="bg-surface rounded-xl border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <MessageSquare className="w-4 h-4" /> Communications
            </h2>
            {communications.length === 0 ? (
              <p className="text-sm text-gray-400">No communications yet.</p>
            ) : (
              <div className="space-y-3">
                {communications.map((comm) => (
                  <div key={comm.id} className="border-l-2 border-gray-200 pl-3">
                    <p className="text-xs text-gray-400">
                      {comm.channel} · {comm.direction} · {new Date(comm.sentAt).toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-700 mt-1">{comm.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
