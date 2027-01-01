'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Filter,
  Plus,
  Pencil,
  Trash2,
  Users,
  X,
  RefreshCw,
  ExternalLink,
  Tag as TagIcon,
} from 'lucide-react';
import {
  BUILTIN_VIEWS,
  criteriaToQuery,
  isEmptyCriteria,
  normalizeCriteria,
  type SegmentCriteria,
} from '@/lib/segments/criteria';
import { can } from '@/lib/auth/permissions';

interface SavedSegment {
  id: string;
  name: string;
  criteria: SegmentCriteria;
  createdAt?: string;
  updatedAt?: string;
}

interface ContactSummary {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  stage: string;
  tags?: { tag: { name: string; color: string | null } }[];
}

interface SegmentsPageProps {
  tenantId?: string;
  onNavigate?: (tabId: string) => void;
}

interface AuthMeResponse {
  id?: string;
  role?: string;
  agentProfile?: { id?: string } | null;
}

interface SegmentCardItem {
  id: string;
  name: string;
  criteria: SegmentCriteria;
  builtin: boolean;
  builtinNote?: string;
}

const STAGE_OPTIONS = ['New Lead', 'Hot', 'Nurturing', 'Active', 'Closed'];

function queryKeyFor(criteria: SegmentCriteria, agentId: string | null): string | null {
  const q = criteriaToQuery(criteria, agentId);
  if (!q) return null;
  const params = new URLSearchParams();
  if (q.stage) params.set('stage', q.stage);
  if (q.tag) params.set('tag', q.tag);
  if (q.owner) params.set('owner', q.owner);
  if (q.priority) params.set('priority', q.priority);
  if (q.search) params.set('search', q.search);
  return params.toString();
}

function criteriaSummaryChips(criteria: SegmentCriteria): string[] {
  const chips: string[] = [];
  if (criteria.stage) chips.push(`Stage: ${criteria.stage}`);
  if (criteria.tag) chips.push(`Tag: ${criteria.tag}`);
  if (criteria.owner === 'mine') chips.push('Owner: Mine');
  if (criteria.owner === 'unassigned') chips.push('Owner: Unassigned');
  if (criteria.priority) chips.push('Priority leads');
  if (criteria.search) chips.push(`Search: "${criteria.search}"`);
  return chips.length > 0 ? chips : ['All tenant contacts'];
}

export default function SegmentsPage({ onNavigate }: SegmentsPageProps) {
  const [segments, setSegments] = useState<SavedSegment[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [agentId, setAgentId] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create / Edit inline form state
  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formStage, setFormStage] = useState('');
  const [formTag, setFormTag] = useState('');
  const [formOwner, setFormOwner] = useState<'' | 'any' | 'mine' | 'unassigned'>('');
  const [formPriority, setFormPriority] = useState(false);
  const [formSearch, setFormSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline "View Contacts" state
  const [viewing, setViewing] = useState<SegmentCardItem | null>(null);
  const [matchedContacts, setMatchedContacts] = useState<ContactSummary[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const viewRequestIdRef = useRef(0);

  const canCreate = role !== null && can(role, 'segments', 'create');
  const canUpdate = role !== null && can(role, 'segments', 'update');
  const canDelete = role !== null && can(role, 'segments', 'delete');

  const allCards = useMemo<SegmentCardItem[]>(() => {
    const saved: SegmentCardItem[] = segments.map((s) => ({
      id: s.id,
      name: s.name,
      criteria: normalizeCriteria(s.criteria),
      builtin: false,
    }));
    const builtins: SegmentCardItem[] = BUILTIN_VIEWS.map((v) => ({
      id: `builtin-${v.id}`,
      name: v.name,
      criteria: v.criteria,
      builtin: true,
      builtinNote:
        v.id === 'company'
          ? 'Same tenant-wide slice as All until multi-branch splitting lands.'
          : undefined,
    }));
    return [...saved, ...builtins];
  }, [segments]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    try {
      const [meRes, segRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/segments', { cache: 'no-store' }),
      ]);

      let resolvedRole: string | null = null;
      let resolvedAgentId: string | null = null;
      if (meRes.ok) {
        const me = (await meRes.json()) as AuthMeResponse;
        resolvedRole = typeof me.role === 'string' ? me.role : null;
        resolvedAgentId = me.agentProfile?.id ?? null;
      }
      setRole(resolvedRole);
      setAgentId(resolvedAgentId);

      if (!segRes.ok) {
        const errBody = (await segRes.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errBody?.error || `Failed to load segments (${segRes.status})`);
      }
      const segBody = (await segRes.json()) as { segments?: SavedSegment[] };
      setSegments(segBody.segments ?? []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Failed to load segments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) await loadData();
    })();
    return () => {
      active = false;
    };
  }, [loadData]);

  // Compute live contact counts for all unique segment queries (deduplicated).
  useEffect(() => {
    if (loading || loadError) return;
    let cancelled = false;

    const uniqueKeys = new Set<string>();
    for (const card of allCards) {
      const key = queryKeyFor(card.criteria, agentId);
      if (key !== null) uniqueKeys.add(key);
    }

    (async () => {
      const results: Record<string, number> = {};
      await Promise.all(
        Array.from(uniqueKeys).map(async (key) => {
          const url = key ? `/api/contacts?${key}` : '/api/contacts';
          try {
            const res = await fetch(url, { cache: 'no-store' });
            if (!res.ok) return;
            const body = (await res.json()) as { contacts?: unknown[] };
            results[key] = Array.isArray(body.contacts) ? body.contacts.length : 0;
          } catch {
            // Leave missing so UI renders '—' instead of fabricating 0
          }
        })
      );
      if (!cancelled) {
        setCounts(results);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [allCards, agentId, loading, loadError]);

  const openCreateForm = () => {
    setFormMode('create');
    setEditingId(null);
    setFormName('');
    setFormStage('');
    setFormTag('');
    setFormOwner('');
    setFormPriority(false);
    setFormSearch('');
    setFormError(null);
  };

  const openEditForm = (seg: SavedSegment) => {
    const c = normalizeCriteria(seg.criteria);
    setFormMode('edit');
    setEditingId(seg.id);
    setFormName(seg.name);
    setFormStage(c.stage ?? '');
    setFormTag(c.tag ?? '');
    setFormOwner(c.owner ?? '');
    setFormPriority(c.priority === true);
    setFormSearch(c.search ?? '');
    setFormError(null);
  };

  const closeForm = () => {
    setFormMode('closed');
    setEditingId(null);
    setFormError(null);
  };

  const buildFormCriteria = (): SegmentCriteria =>
    normalizeCriteria({
      stage: formStage || null,
      tag: formTag || null,
      owner: formOwner || undefined,
      priority: formPriority ? true : undefined,
      search: formSearch || null,
    });

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = formName.trim();
    if (!trimmedName || saving) return;

    const criteria = buildFormCriteria();
    setSaving(true);
    setFormError(null);
    setActionError(null);

    try {
      const isEdit = formMode === 'edit' && editingId !== null;
      const endpoint = isEdit ? `/api/segments/${editingId}` : '/api/segments';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmedName, criteria }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || `Failed to ${isEdit ? 'update' : 'create'} segment (${res.status})`);
      }

      const body = (await res.json()) as { segment: SavedSegment };
      if (isEdit) {
        setSegments((prev) => prev.map((s) => (s.id === editingId ? body.segment : s)));
        if (viewing?.id === editingId) {
          setViewing({
            id: body.segment.id,
            name: body.segment.name,
            criteria: normalizeCriteria(body.segment.criteria),
            builtin: false,
          });
        }
      } else {
        setSegments((prev) => [...prev, body.segment]);
      }
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save segment');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (seg: SavedSegment) => {
    if (deletingId) return;
    setDeletingId(seg.id);
    setConfirmDeleteId(null);
    setActionError(null);
    try {
      const res = await fetch(`/api/segments/${encodeURIComponent(seg.id)}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || `Failed to delete segment (${res.status})`);
      }
      setSegments((prev) => prev.filter((s) => s.id !== seg.id));
      if (editingId === seg.id) closeForm();
      if (viewing?.id === seg.id) {
        setViewing(null);
        setMatchedContacts([]);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete segment');
    } finally {
      setDeletingId(null);
    }
  };

  const handleViewContacts = async (card: SegmentCardItem) => {
    const reqId = ++viewRequestIdRef.current;

    if (viewing?.id === card.id) {
      setViewing(null);
      setMatchedContacts([]);
      setContactsError(null);
      setContactsLoading(false);
      return;
    }

    setViewing(card);
    setMatchedContacts([]);
    setContactsError(null);

    const key = queryKeyFor(card.criteria, agentId);
    if (key === null) {
      setContactsError('This segment filters by "My contacts", which requires a signed-in agent profile.');
      setContactsLoading(false);
      return;
    }

    setContactsLoading(true);
    try {
      const url = key ? `/api/contacts?${key}` : '/api/contacts';
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || `Failed to load matching contacts (${res.status})`);
      }
      const body = (await res.json()) as { contacts?: ContactSummary[] };
      if (viewRequestIdRef.current !== reqId) return;
      const list = body.contacts ?? [];
      setMatchedContacts(list);
      setCounts((prev) => ({ ...prev, [key]: list.length }));
    } catch (err) {
      if (viewRequestIdRef.current !== reqId) return;
      setContactsError(err instanceof Error ? err.message : 'Could not load matching contacts');
    } finally {
      if (viewRequestIdRef.current === reqId) {
        setContactsLoading(false);
      }
    }
  };

  return (
    <div className="space-y-6 text-gray-800">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Filter className="w-5 h-5 text-blue-600" />
            Segments (Smart Lists)
          </h3>
          <p className="text-sm text-gray-500">
            Saved audience slices built from real contact attributes. View matching contacts or refine filters anytime.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            title="Refresh segments"
            aria-label="Refresh segments"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={formMode === 'closed' ? openCreateForm : closeForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
            >
              {formMode === 'closed' ? (
                <>
                  <Plus className="w-4 h-4" /> Create Segment
                </>
              ) : (
                <>
                  <X className="w-4 h-4" /> Close Form
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {/* Create / Edit inline form */}
      {formMode !== 'closed' && (
        <form
          onSubmit={handleSubmitForm}
          className="rounded-xl border border-gray-200 bg-gray-50 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-gray-900">
              {formMode === 'edit' ? 'Edit Segment' : 'Create Saved Segment'}
            </h4>
            <button
              type="button"
              onClick={closeForm}
              title="Close segment form"
              aria-label="Close segment form"
              className="p-1 text-gray-400 hover:text-gray-600 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="block text-sm">
              <span className="block text-xs font-medium text-gray-700 mb-1">Segment Name *</span>
              <input
                type="text"
                required
                aria-label="Segment name"
                placeholder="e.g. Hot Buyers"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-sm">
              <span className="block text-xs font-medium text-gray-700 mb-1">Stage</span>
              <select
                aria-label="Filter by stage"
                value={formStage}
                onChange={(e) => setFormStage(e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Any stage</option>
                {formStage && !STAGE_OPTIONS.includes(formStage) && (
                  <option value={formStage}>{formStage}</option>
                )}
                {STAGE_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="block text-xs font-medium text-gray-700 mb-1">Tag</span>
              <input
                type="text"
                aria-label="Filter by tag"
                placeholder="e.g. buyer"
                value={formTag}
                onChange={(e) => setFormTag(e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-sm">
              <span className="block text-xs font-medium text-gray-700 mb-1">Owner</span>
              <select
                aria-label="Filter by owner"
                value={formOwner}
                onChange={(e) => setFormOwner(e.target.value as '' | 'any' | 'mine' | 'unassigned')}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Any owner</option>
                <option value="mine" disabled={!agentId}>
                  My contacts{!agentId ? ' (requires agent profile)' : ''}
                </option>
                <option value="unassigned">Unassigned</option>
              </select>
            </label>

            <label className="block text-sm">
              <span className="block text-xs font-medium text-gray-700 mb-1">Search Keyword</span>
              <input
                type="text"
                aria-label="Search keyword"
                placeholder="Name, email, or phone"
                value={formSearch}
                onChange={(e) => setFormSearch(e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
              />
            </label>

            <label className="flex items-center gap-2 pt-6 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={formPriority}
                onChange={(e) => setFormPriority(e.target.checked)}
                className="rounded border-gray-300 text-blue-600"
              />
              <span>Priority leads only (hot / immediate)</span>
            </label>
          </div>

          {formError && (
            <p role="alert" className="text-sm text-red-600">{formError}</p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving || !formName.trim()}
              className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-md hover:bg-gray-800 disabled:opacity-50"
            >
              {saving ? 'Saving…' : formMode === 'edit' ? 'Update Segment' : 'Save Segment'}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 border border-gray-300 bg-white text-sm text-gray-700 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Loading / Error state */}
      {loading ? (
        <div aria-live="polite" className="py-8 text-center text-sm text-gray-500">Loading segments…</div>
      ) : loadError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <p className="font-medium">Could not load segments.</p>
          <p className="mt-1">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="mt-3 rounded-md bg-red-600 px-3 py-1.5 text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Saved Segments */}
          <section className="space-y-3">
            <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
              Saved Segments ({segments.length})
            </h4>

            {segments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-6 text-center space-y-2">
                <p className="text-sm text-gray-600">
                  No saved segments yet.{canCreate ? ' Create a segment to save a reusable audience slice.' : ' Saved views created in Contact List will also appear here.'}
                </p>
                {canCreate && formMode === 'closed' && (
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                  >
                    <Plus className="w-4 h-4" /> Create your first segment
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {segments.map((seg) => {
                  const criteria = normalizeCriteria(seg.criteria);
                  const key = queryKeyFor(criteria, agentId);
                  const count = key !== null ? counts[key] : undefined;
                  const isViewing = viewing?.id === seg.id;
                  const chips = criteriaSummaryChips(criteria);

                  return (
                    <div
                      key={seg.id}
                      className={`p-5 bg-white border rounded-xl shadow-sm transition-shadow ${
                        isViewing ? 'border-blue-500 ring-1 ring-blue-200' : 'border-gray-200 hover:shadow-md'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h5 className="text-base font-semibold text-gray-900">{seg.name}</h5>
                        <div className="flex items-center gap-1">
                          {confirmDeleteId === seg.id ? (
                            <div className="flex items-center gap-1" role="group" aria-label={`Confirm deleting ${seg.name}`}>
                              <button
                                type="button"
                                onClick={() => void handleDelete(seg)}
                                disabled={deletingId === seg.id}
                                className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded disabled:opacity-50"
                              >
                                {deletingId === seg.id ? 'Deleting…' : 'Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                disabled={deletingId === seg.id}
                                className="px-2 py-1 text-xs font-medium text-gray-700 border border-gray-300 bg-white hover:bg-gray-50 rounded disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              {canUpdate && (
                                <button
                                  type="button"
                                  onClick={() => openEditForm(seg)}
                                  title={`Edit segment ${seg.name}`}
                                  aria-label={`Edit segment ${seg.name}`}
                                  className="p-1.5 text-gray-400 hover:text-blue-600 rounded"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(seg.id)}
                                  disabled={deletingId === seg.id}
                                  title={`Delete segment ${seg.name}`}
                                  aria-label={`Delete segment ${seg.name}`}
                                  className="p-1.5 text-gray-400 hover:text-red-600 rounded disabled:opacity-50"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      <p className="text-sm text-gray-500 mt-1 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-gray-400" />
                        {key === null
                          ? 'Agent profile required'
                          : typeof count === 'number'
                            ? `${count} ${count === 1 ? 'contact' : 'contacts'}`
                            : 'Count unavailable'}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {chips.map((chip) => (
                          <span
                            key={chip}
                            className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void handleViewContacts({
                            id: seg.id,
                            name: seg.name,
                            criteria,
                            builtin: false,
                          })
                        }
                        aria-expanded={isViewing}
                        className={`mt-4 w-full py-2 border rounded-lg text-sm font-medium transition-colors ${
                          isViewing
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {isViewing ? 'Hide Contacts' : 'View Contacts'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Built-in Smart Lists */}
          <section className="space-y-3">
            <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
              Built-in Smart Lists
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {BUILTIN_VIEWS.map((v) => {
                const id = `builtin-${v.id}`;
                const criteria = v.criteria;
                const key = queryKeyFor(criteria, agentId);
                const count = key !== null ? counts[key] : undefined;
                const isViewing = viewing?.id === id;
                const chips = criteriaSummaryChips(criteria);
                const builtinNote =
                  v.id === 'company'
                    ? 'Same tenant-wide slice as All until multi-branch splitting lands.'
                    : undefined;

                return (
                  <div
                    key={id}
                    className={`p-5 bg-white border rounded-xl transition-shadow ${
                      isViewing ? 'border-blue-500 ring-1 ring-blue-200' : 'border-gray-200 hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="text-base font-semibold text-gray-900">{v.name}</h5>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        Built-in
                      </span>
                    </div>

                    <p className="text-sm text-gray-500 mt-1 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-gray-400" />
                      {key === null
                        ? 'Agent profile required'
                        : typeof count === 'number'
                          ? `${count} ${count === 1 ? 'contact' : 'contacts'}`
                          : 'Count unavailable'}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {chips.map((chip) => (
                        <span
                          key={chip}
                          className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
                        >
                          {chip}
                        </span>
                      ))}
                    </div>

                    {builtinNote && (
                      <p className="mt-2 text-xs text-gray-400">
                        {builtinNote}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        void handleViewContacts({
                          id,
                          name: v.name,
                          criteria,
                          builtin: true,
                        })
                      }
                      aria-expanded={isViewing}
                      className={`mt-4 w-full py-2 border rounded-lg text-sm font-medium transition-colors ${
                        isViewing
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {isViewing ? 'Hide Contacts' : 'View Contacts'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Inline matching contacts drawer */}
      {viewing && (
        <section
          aria-label={`Contacts matching ${viewing.name}`}
          className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-semibold text-gray-900">
                Contacts in &ldquo;{viewing.name}&rdquo;
              </h4>
              <p className="text-xs text-gray-600 mt-0.5">
                {isEmptyCriteria(viewing.criteria)
                  ? 'Showing all contacts in your workspace.'
                  : 'Filtered directly by the server using this segment’s criteria.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('contacts')}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                >
                  Open Contacts Tab
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setViewing(null);
                  setMatchedContacts([]);
                  setContactsError(null);
                }}
                title="Close matching contacts"
                aria-label="Close matching contacts"
                className="p-1.5 text-gray-500 hover:text-gray-800 rounded-md hover:bg-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {contactsLoading ? (
            <p aria-live="polite" className="text-sm text-gray-500">Loading matching contacts…</p>
          ) : contactsError ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {contactsError}
            </div>
          ) : matchedContacts.length === 0 ? (
            <p className="text-sm text-gray-600">
              No contacts match this segment yet. Add or update contacts to populate this list.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 border-b border-gray-200 text-xs text-gray-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Name</th>
                    <th className="px-4 py-2.5 font-medium">Contact Info</th>
                    <th className="px-4 py-2.5 font-medium">Stage</th>
                    <th className="px-4 py-2.5 font-medium">Tags</th>
                    <th className="px-4 py-2.5 font-medium text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {matchedContacts.map((c) => {
                    const fullName = `${c.firstName} ${c.lastName ?? ''}`.trim();
                    return (
                      <tr key={c.id} className="hover:bg-gray-50">
                        <td className="px-4 py-2.5 font-medium text-gray-900">
                          <Link href={`/contacts/${encodeURIComponent(c.id)}`} className="hover:text-blue-600 hover:underline">
                            {fullName}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-gray-600">
                          <div>{c.email || '—'}</div>
                          {c.phone && <div className="text-xs text-gray-400">{c.phone}</div>}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
                            {c.stage}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {(c.tags ?? []).map((t, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-xs text-gray-700"
                              >
                                <TagIcon className="w-3 h-3 text-gray-400" /> {t.tag.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Link
                            href={`/contacts/${encodeURIComponent(c.id)}`}
                            title={`Open ${fullName} profile`}
                            aria-label={`Open ${fullName} profile`}
                            className="inline-flex items-center p-1 text-gray-400 hover:text-blue-600 rounded"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
