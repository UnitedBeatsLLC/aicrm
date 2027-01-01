'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import {
    Users,
    Filter,
    Plus,
    Search,
    Tag as TagIcon,
    ExternalLink,
    AlertCircle,
    RefreshCw,
    X,
    Download,
    Kanban,
} from 'lucide-react';
import { can } from '@/lib/auth/permissions';
import { LEAD_STATUSES, type LeadStatus } from '@/lib/contacts/query';

interface ContactLeadSummary {
    id: string;
    status: string;
    stage?: { id?: string; name: string; color: string | null } | null;
}

interface ContactTagJoin {
    tag?: { name: string; color?: string | null } | null;
    name?: string;
}

interface Contact {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string | null;
    phone: string | null;
    stage: string | null;
    source: string | null;
    createdAt: string;
    tags?: ContactTagJoin[] | string | string[] | null;
    isLead?: boolean;
    lead?: ContactLeadSummary | null;
    leads?: ContactLeadSummary[];
}

interface ContactsApiResponse {
    contacts: Contact[];
}

interface MeResponse {
    role?: string;
}

interface ContactManagerProps {
    tenantId?: string;
    onNavigate?: (tabId: string) => void;
}

const STANDARD_STAGES = ['New Lead', 'Contacted', 'Nurturing', 'Hot', 'Active', 'Closed'];

const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
    new: 'New',
    active: 'Active',
    hot: 'Hot',
    cold: 'Cold',
    closed_won: 'Closed Won',
    closed_lost: 'Closed Lost',
};

const STAGE_BADGE_CLASS: Record<string, string> = {
    hot: 'bg-red-100 text-red-800',
    closed_won: 'bg-green-100 text-green-800',
    closed_lost: 'bg-amber-100 text-amber-800',
    closed: 'bg-green-100 text-green-800',
    active: 'bg-blue-100 text-blue-800',
    new: 'bg-gray-100 text-gray-800',
};

async function readError(res: Response, fallback: string): Promise<string> {
    const body = await res.json().catch(() => null);
    return (body && typeof body.error === 'string' && body.error) || fallback;
}

const fetcher = async (url: string): Promise<ContactsApiResponse> => {
    const res = await fetch(url);
    const body = await res.json().catch(() => null);
    if (!res.ok) {
        throw new Error(
            (body && typeof body.error === 'string' && body.error) ||
                `Failed to load contacts (${res.status})`
        );
    }
    return {
        contacts: Array.isArray(body?.contacts) ? (body.contacts as Contact[]) : [],
    };
};

function getTagEntries(tags: Contact['tags']): Array<{ name: string; color: string | null }> {
    if (!tags) return [];
    const raw: unknown = tags;
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        return trimmed ? [{ name: trimmed, color: null }] : [];
    }
    if (!Array.isArray(raw)) return [];
    return raw
        .map((item) => {
            if (typeof item === 'string') {
                const trimmed = item.trim();
                return trimmed ? { name: trimmed, color: null } : null;
            }
            const rec = item as ContactTagJoin | null;
            const name = rec?.tag?.name ?? rec?.name ?? '';
            if (!name) return null;
            return { name, color: rec?.tag?.color ?? null };
        })
        .filter((entry): entry is { name: string; color: string | null } => entry !== null);
}

function resolveStageDisplay(contact: Contact): { label: string; badgeClass: string } {
    const primaryLead = contact.lead ?? contact.leads?.[0] ?? null;
    const pipelineStage = primaryLead?.stage?.name?.trim() || null;
    const contactStage = contact.stage?.trim() || null;
    const leadStatus = primaryLead?.status?.trim().toLowerCase() || null;

    if (pipelineStage) {
        const key = pipelineStage.toLowerCase();
        return {
            label: pipelineStage,
            badgeClass: STAGE_BADGE_CLASS[key] ?? 'bg-indigo-100 text-indigo-800',
        };
    }
    if (contactStage) {
        const key = contactStage.toLowerCase();
        return {
            label: contactStage,
            badgeClass: STAGE_BADGE_CLASS[key] ?? 'bg-blue-100 text-blue-800',
        };
    }
    if (leadStatus) {
        const label =
            LEAD_STATUS_LABELS[leadStatus as LeadStatus] ?? leadStatus.replace(/_/g, ' ');
        return {
            label,
            badgeClass: STAGE_BADGE_CLASS[leadStatus] ?? 'bg-blue-100 text-blue-800',
        };
    }
    return { label: 'Contact', badgeClass: 'bg-gray-100 text-gray-700' };
}

export default function ContactManager({ onNavigate }: ContactManagerProps) {
    const [stageFilter, setStageFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [searchFilter, setSearchFilter] = useState<string>('');
    const [tagFilter, setTagFilter] = useState<string>('');

    const [isAdding, setIsAdding] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [newContact, setNewContact] = useState({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        initialTags: '',
    });

    const queryString = useMemo(() => {
        const params = new URLSearchParams();
        if (stageFilter) params.set('stage', stageFilter);
        if (statusFilter) params.set('status', statusFilter);
        if (searchFilter.trim()) params.set('search', searchFilter.trim());
        if (tagFilter.trim()) params.set('tag', tagFilter.trim());
        const qs = params.toString();
        return qs ? `/api/contacts?${qs}` : '/api/contacts';
    }, [stageFilter, statusFilter, searchFilter, tagFilter]);

    const { data, error, isLoading, mutate } = useSWR<ContactsApiResponse>(queryString, fetcher);
    const { data: me } = useSWR<MeResponse>(
        '/api/auth/me',
        async (url: string) => {
            const res = await fetch(url);
            if (!res.ok) return {};
            return (await res.json().catch(() => ({}))) as MeResponse;
        },
        { revalidateOnFocus: false, shouldRetryOnError: false }
    );

    const canCreateLead = me?.role
        ? can(me.role, 'contacts', 'create') && can(me.role, 'leads', 'create')
        : true;

    const contacts = useMemo(() => data?.contacts ?? [], [data?.contacts]);
    const loadError = error instanceof Error ? error.message : error ? 'Failed to load contacts' : null;
    const hasActiveFilters = Boolean(stageFilter || statusFilter || searchFilter.trim() || tagFilter.trim());

    const availableStages = useMemo(() => {
        const set = new Set<string>(STANDARD_STAGES);
        for (const c of contacts) {
            if (c.stage?.trim()) set.add(c.stage.trim());
            const leadStage = (c.lead ?? c.leads?.[0])?.stage?.name?.trim();
            if (leadStage) set.add(leadStage);
        }
        if (stageFilter) set.add(stageFilter);
        return Array.from(set);
    }, [contacts, stageFilter]);

    const handleClearFilters = () => {
        setStageFilter('');
        setStatusFilter('');
        setSearchFilter('');
        setTagFilter('');
    };

    const handleAddContact = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        if (!newContact.firstName.trim()) {
            setFormError('First name is required.');
            return;
        }

        setSaving(true);
        setFormError(null);
        try {
            const payload = {
                firstName: newContact.firstName.trim(),
                lastName: newContact.lastName.trim() || null,
                email: newContact.email.trim() || null,
                phone: newContact.phone.trim() || null,
                initialTags: newContact.initialTags
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean),
                isLead: true,
            };

            const res = await fetch('/api/contacts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (!res.ok) {
                setFormError(await readError(res, `Failed to create lead (${res.status})`));
                return;
            }

            setIsAdding(false);
            setNewContact({ firstName: '', lastName: '', email: '', phone: '', initialTags: '' });
            await mutate();
        } catch (err) {
            setFormError(err instanceof Error ? err.message : 'Network error while creating lead');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="max-w-6xl mx-auto p-6 space-y-6 text-gray-800">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                        <Users className="w-6 h-6 text-indigo-600" />
                        Smart Contact Management
                    </h2>
                    <p className="text-sm text-gray-500">
                        Browse contacts and leads, filter by stage, status, or tag, and open any profile to log activity.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {onNavigate && (
                        <>
                            <button
                                type="button"
                                onClick={() => onNavigate('pipeline')}
                                title="Open Pipeline board"
                                className="border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition flex items-center gap-1.5"
                            >
                                <Kanban className="w-4 h-4" /> Pipeline
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigate('contact-list')}
                                title="Open Contact List for CSV import and export"
                                className="border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition flex items-center gap-1.5"
                            >
                                <Download className="w-4 h-4" /> CSV Import / Export
                            </button>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            setFormError(null);
                            setIsAdding((prev) => !prev);
                        }}
                        disabled={!canCreateLead}
                        aria-expanded={isAdding}
                        aria-controls="quick-add-lead-form"
                        title={
                            canCreateLead
                                ? 'Add a new lead to your CRM and pipeline'
                                : 'Your role does not have permission to create leads'
                        }
                        className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition flex items-center gap-2"
                    >
                        <Plus className="w-4 h-4" /> Add Lead
                    </button>
                </div>
            </div>

            {/* Add Lead Form */}
            {isAdding && (
                <div
                    id="quick-add-lead-form"
                    className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4"
                >
                    <div className="flex items-center justify-between">
                        <h3 className="font-semibold">Quick Add Lead</h3>
                        <button
                            type="button"
                            onClick={() => {
                                setIsAdding(false);
                                setFormError(null);
                            }}
                            title="Close quick add lead form"
                            aria-label="Close quick add lead form"
                            className="p-1 text-gray-400 hover:text-gray-700 rounded"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {formError && (
                        <div
                            role="alert"
                            className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                        >
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{formError}</span>
                        </div>
                    )}

                    <form onSubmit={handleAddContact} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
                        <input
                            required
                            aria-label="First Name"
                            placeholder="First Name *"
                            className="border rounded-md px-3 py-2 text-sm"
                            value={newContact.firstName}
                            onChange={(e) => setNewContact({ ...newContact, firstName: e.target.value })}
                        />
                        <input
                            aria-label="Last Name"
                            placeholder="Last Name"
                            className="border rounded-md px-3 py-2 text-sm"
                            value={newContact.lastName}
                            onChange={(e) => setNewContact({ ...newContact, lastName: e.target.value })}
                        />
                        <input
                            type="email"
                            aria-label="Email"
                            placeholder="Email"
                            className="border rounded-md px-3 py-2 text-sm"
                            value={newContact.email}
                            onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                        />
                        <input
                            type="tel"
                            aria-label="Phone"
                            placeholder="Phone"
                            className="border rounded-md px-3 py-2 text-sm"
                            value={newContact.phone}
                            onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                        />
                        <input
                            aria-label="Tags (comma separated)"
                            placeholder="Tags (comma separated)"
                            className="border rounded-md px-3 py-2 text-sm"
                            value={newContact.initialTags}
                            onChange={(e) => setNewContact({ ...newContact, initialTags: e.target.value })}
                        />
                        <button
                            type="submit"
                            disabled={saving}
                            title={saving ? 'Saving lead...' : 'Save new lead'}
                            className="bg-gray-900 text-white rounded-md px-4 py-2 text-sm font-medium hover:bg-gray-800 disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : 'Save Lead'}
                        </button>
                    </form>
                </div>
            )}

            {/* Smart Filters */}
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-wrap gap-3 items-center">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                    <Filter className="w-4 h-4" /> Filters:
                </div>

                <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        aria-label="Search contacts"
                        placeholder="Search name, email, phone..."
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                        className="pl-9 pr-3 py-1.5 border border-gray-300 rounded-md text-sm"
                    />
                </div>

                <select
                    aria-label="Filter by stage"
                    value={stageFilter}
                    onChange={(e) => setStageFilter(e.target.value)}
                    className="border border-gray-300 rounded-md text-sm px-3 py-1.5 focus:ring-indigo-500"
                >
                    <option value="">All Stages</option>
                    {availableStages.map((stage) => (
                        <option key={stage} value={stage}>
                            {stage}
                        </option>
                    ))}
                </select>

                <select
                    aria-label="Filter by lead status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="border border-gray-300 rounded-md text-sm px-3 py-1.5 focus:ring-indigo-500"
                >
                    <option value="">All Statuses</option>
                    {LEAD_STATUSES.map((status) => (
                        <option key={status} value={status}>
                            {LEAD_STATUS_LABELS[status]}
                        </option>
                    ))}
                </select>

                <div className="relative">
                    <TagIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        aria-label="Filter by tag"
                        placeholder="Tag (e.g. buyer)..."
                        value={tagFilter}
                        onChange={(e) => setTagFilter(e.target.value)}
                        className="pl-9 pr-3 py-1.5 border border-gray-300 rounded-md text-sm"
                    />
                </div>

                {hasActiveFilters && (
                    <button
                        type="button"
                        onClick={handleClearFilters}
                        title="Clear all active filters"
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-800 px-2 py-1"
                    >
                        Clear filters
                    </button>
                )}
            </div>

            {/* Load error banner */}
            {loadError && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                    <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{loadError}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => mutate()}
                        title="Retry loading contacts"
                        className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {/* Table */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-gray-50 border-b border-gray-200 text-gray-600">
                            <tr>
                                <th className="px-6 py-4 font-medium">Name</th>
                                <th className="px-6 py-4 font-medium">Contact Info</th>
                                <th className="px-6 py-4 font-medium">Stage</th>
                                <th className="px-6 py-4 font-medium">Tags</th>
                                <th className="px-6 py-4 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {isLoading && !data ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                                        Loading contacts...
                                    </td>
                                </tr>
                            ) : loadError && !data ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                                        Could not load contacts. Click Retry above to try again.
                                    </td>
                                </tr>
                            ) : contacts.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                                        {hasActiveFilters
                                            ? 'No contacts match the current filters. Clear filters to see all contacts.'
                                            : 'No contacts yet. Click Add Lead to create your first lead.'}
                                    </td>
                                </tr>
                            ) : (
                                contacts.map((c) => {
                                    const fullName = [c.firstName, c.lastName].filter(Boolean).join(' ') || 'Unnamed contact';
                                    const stageDisplay = resolveStageDisplay(c);
                                    const tagEntries = getTagEntries(c.tags);
                                    return (
                                        <tr key={c.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 font-medium text-gray-900">
                                                <Link href={`/contacts/${encodeURIComponent(c.id)}`} className="hover:text-indigo-600 hover:underline">
                                                    {fullName}
                                                </Link>
                                            </td>
                                            <td className="px-6 py-4 text-gray-500">
                                                <div className="flex flex-col gap-0.5">
                                                    <span>{c.email || '-'}</span>
                                                    {c.phone && <span className="text-xs text-gray-400">{c.phone}</span>}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${stageDisplay.badgeClass}`}
                                                >
                                                    {stageDisplay.label}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                {tagEntries.length === 0 ? (
                                                    <span className="text-gray-400">-</span>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1">
                                                        {tagEntries.map((t, i) => (
                                                            <span
                                                                key={`${t.name}-${i}`}
                                                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs border border-gray-200 bg-gray-50"
                                                            >
                                                                <TagIcon
                                                                    className="w-3 h-3 text-gray-400"
                                                                    style={t.color ? { color: t.color } : undefined}
                                                                />
                                                                {t.name}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <Link
                                                    href={`/contacts/${encodeURIComponent(c.id)}`}
                                                    title={`Open ${fullName} profile`}
                                                    aria-label={`Open ${fullName} profile`}
                                                    className="inline-flex items-center p-1 text-gray-400 hover:text-indigo-600 rounded transition"
                                                >
                                                    <ExternalLink className="w-4 h-4" />
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
