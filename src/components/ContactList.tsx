'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import {
  Search, Plus, Download, Upload, ChevronLeft, ChevronRight,
  Phone, Mail, Pencil, Trash2, X, AlertCircle,
} from 'lucide-react';
import { can } from '@/lib/auth/permissions';

interface ContactLead {
  id: string;
  status: string;
  stage?: { id?: string; name: string; color: string | null } | null;
}

interface ContactTagJoin {
  tag?: { id?: string; name: string; color?: string | null } | null;
  name?: string;
}

interface Contact {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  tags?: ContactTagJoin[] | string | null;
  isLead?: boolean;
  createdAt: string;
  lead?: ContactLead | null;
  leads?: ContactLead[];
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ContactsResponse {
  contacts: Contact[];
  pagination?: Pagination;
}

const LEAD_STATUS_COLORS: Record<string, string> = {
  new: 'bg-gray-100 text-gray-700',
  active: 'bg-blue-100 text-blue-700',
  hot: 'bg-red-100 text-red-700',
  cold: 'bg-slate-100 text-slate-700',
  closed_won: 'bg-green-100 text-green-700',
  closed_lost: 'bg-amber-100 text-amber-700',
};

async function readError(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  return (body && typeof body.error === 'string' && body.error) || fallback;
}

const fetcher = async (url: string): Promise<ContactsResponse> => {
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error((body && typeof body.error === 'string' && body.error) || `Failed to load contacts (${res.status})`);
  }
  return body as ContactsResponse;
};

function getDisplayName(contact: Pick<Contact, 'firstName' | 'lastName'>): string {
  return [contact.firstName, contact.lastName].filter(Boolean).join(' ');
}

function getTagNames(tags: Contact['tags']): string[] {
  if (!tags) return [];
  if (typeof tags === 'string') {
    try {
      const parsed = JSON.parse(tags);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => (typeof item === 'string' ? item : item?.name ?? item?.tag?.name ?? ''))
          .filter((s): s is string => typeof s === 'string' && s.trim() !== '');
      }
    } catch {
      return tags.trim() ? [tags.trim()] : [];
    }
    return [];
  }
  if (Array.isArray(tags)) {
    return tags
      .map((item) => (typeof item === 'string' ? item : item?.tag?.name ?? item?.name ?? ''))
      .filter((s): s is string => typeof s === 'string' && s.trim() !== '');
  }
  return [];
}

export default function ContactList() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    imported: number;
    skipped: number;
    errors?: { row: number; message: string }[];
  } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [newContact, setNewContact] = useState({
    firstName: '', lastName: '', email: '', phone: '', isLead: false,
  });

  const params = new URLSearchParams({
    page: String(page),
    limit: '25',
    sort: 'createdAt',
    order: 'desc',
  });
  if (search) params.set('search', search);
  if (statusFilter) params.set('status', statusFilter);

  const { data, error, isLoading, mutate } = useSWR<ContactsResponse>(
    `/api/contacts?${params}`,
    fetcher
  );
  const { data: me, isLoading: meLoading } = useSWR<{ role?: string }>(
    '/api/auth/me',
    async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) return {};
      return (await res.json().catch(() => ({}))) as { role?: string };
    },
    { revalidateOnFocus: false, shouldRetryOnError: false }
  );

  const canDeleteContact = me?.role ? can(me.role, 'contacts', 'delete') : false;
  const deleteDisabledReason = meLoading
    ? 'Checking delete permission...'
    : !me?.role
      ? 'Sign in with an admin role to delete contacts'
      : 'Deleting contacts requires an admin role';

  const loadError = error instanceof Error ? error.message : error ? 'Failed to load contacts' : null;
  const contacts = data?.contacts ?? [];
  const pagination = data?.pagination ?? {
    page,
    limit: 25,
    total: contacts.length,
    totalPages: contacts.length > 0 ? 1 : 0,
  };
  const hasActiveFilters = Boolean(search || statusFilter);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
    setPage(1);
  };

  const handleImport = async () => {
    if (!importFile || importing) return;
    setImporting(true);
    setImportError(null);
    const formData = new FormData();
    formData.append('file', importFile);

    try {
      const res = await fetch('/api/contacts/import', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        setImportError(await readError(res, `Import failed (${res.status})`));
        return;
      }
      const payload = await res.json();
      setImportResult(payload);
      setImportFile(null);
      await mutate();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Network error while importing contacts');
    } finally {
      setImporting(false);
    }
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    setActionError(null);
    try {
      const exportParams = new URLSearchParams();
      if (search) exportParams.set('search', search);
      if (statusFilter) exportParams.set('status', statusFilter);
      const exportUrl = exportParams.toString()
        ? `/api/contacts/export?${exportParams}`
        : '/api/contacts/export';
      const res = await fetch(exportUrl);
      if (!res.ok) {
        setActionError(await readError(res, `Failed to export contacts (${res.status})`));
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="?([^"]+)"?/i);
      const filename = match?.[1] || `aicrm-contacts-export-${new Date().toISOString().split('T')[0]}.csv`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Network error while exporting contacts');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (contact: Contact) => {
    const displayName = getDisplayName(contact);
    if (confirmDeleteId !== contact.id) {
      setConfirmDeleteId(contact.id);
      setActionError(null);
      return;
    }
    setDeletingId(contact.id);
    setActionError(null);
    try {
      const res = await fetch(`/api/contacts/${encodeURIComponent(contact.id)}`, { method: 'DELETE' });
      if (!res.ok) {
        setActionError(await readError(res, `Failed to delete ${displayName} (${res.status})`));
        return;
      }
      setConfirmDeleteId(null);
      if (contacts.length === 1 && page > 1) {
        setPage((p) => Math.max(1, p - 1));
      }
      await mutate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `Network error while deleting ${displayName}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adding) return;
    setAdding(true);
    setAddError(null);
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: newContact.firstName.trim(),
          lastName: newContact.lastName.trim() || null,
          email: newContact.email.trim() || null,
          phone: newContact.phone.trim() || null,
          isLead: newContact.isLead,
        }),
      });
      if (!res.ok) {
        setAddError(await readError(res, `Failed to add contact (${res.status})`));
        return;
      }
      setShowAdd(false);
      setNewContact({ firstName: '', lastName: '', email: '', phone: '', isLead: false });
      setPage(1);
      await mutate();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Network error while adding contact');
    } finally {
      setAdding(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact || savingEdit) return;
    setSavingEdit(true);
    setEditError(null);

    try {
      const res = await fetch(`/api/contacts/${encodeURIComponent(editingContact.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: editingContact.firstName.trim(),
          lastName: editingContact.lastName?.trim() || null,
          email: editingContact.email?.trim() || null,
          phone: editingContact.phone?.trim() || null,
        }),
      });
      if (!res.ok) {
        setEditError(await readError(res, `Failed to update contact (${res.status})`));
        return;
      }
      setEditingContact(null);
      await mutate();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Network error while updating contact');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <form onSubmit={handleSearch} className="flex gap-2 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search contacts..."
              aria-label="Search contacts"
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by lead status"
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="">All Statuses</option>
            <option value="new">New</option>
            <option value="active">Active</option>
            <option value="hot">Hot</option>
            <option value="cold">Cold</option>
            <option value="closed_won">Closed Won</option>
            <option value="closed_lost">Closed Lost</option>
          </select>
          <button
            type="submit"
            title="Apply contact search"
            className="px-4 py-2 bg-zinc-900 text-white rounded-lg text-sm hover:bg-zinc-800"
          >
            Search
          </button>
        </form>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setImportError(null);
              setShowImport(true);
            }}
            title="Import contacts from CSV"
            className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
          >
            <Upload className="w-4 h-4" /> Import
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            title={exporting ? 'Exporting contacts...' : 'Download contacts as CSV'}
            className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> {exporting ? 'Exporting...' : 'Export'}
          </button>
          <button
            type="button"
            onClick={() => {
              setAddError(null);
              setShowAdd(true);
            }}
            title="Add a new contact"
            className="flex items-center gap-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add Contact
          </button>
        </div>
      </div>

      {/* Action error banner (delete / export) */}
      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            title="Dismiss error"
            aria-label="Dismiss error"
            className="text-red-600 hover:text-red-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Import Modal */}
      {showImport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Import contacts from CSV"
            className="bg-surface rounded-xl shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-lg">Import Contacts (CSV)</h3>
              <button
                type="button"
                onClick={() => {
                  setShowImport(false);
                  setImportResult(null);
                  setImportError(null);
                }}
                title="Close"
                aria-label="Close import dialog"
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {importError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {importError}
              </div>
            )}

            {!importResult ? (
              <>
                <p className="text-sm text-gray-600">
                  Upload a CSV file with headers: First Name, Last Name, Email, Phone, etc.
                </p>
                <input
                  type="file"
                  accept=".csv"
                  aria-label="Choose CSV file to import"
                  onChange={(e) => {
                    setImportFile(e.target.files?.[0] || null);
                    setImportError(null);
                  }}
                  className="w-full text-sm"
                />
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={!importFile || importing}
                  title={
                    !importFile
                      ? 'Choose a CSV file to enable import'
                      : importing
                        ? 'Importing contacts...'
                        : 'Import selected CSV file'
                  }
                  className="w-full bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                >
                  {importing ? 'Importing...' : 'Import Contacts'}
                </button>
              </>
            ) : (
              <div className="space-y-2">
                <div className="p-3 bg-green-50 text-green-700 rounded-lg text-sm">
                  Imported {importResult.imported} contacts
                  {importResult.skipped > 0 && ` (${importResult.skipped} skipped)`}
                </div>
                {importResult.errors?.map((err, i) => (
                  <p key={i} className="text-xs text-red-600">Row {err.row}: {err.message}</p>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setShowImport(false);
                    setImportResult(null);
                    setImportError(null);
                  }}
                  title="Close import summary"
                  className="w-full bg-gray-100 py-2 rounded-lg text-sm hover:bg-gray-200"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Contact Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add contact"
            className="bg-surface rounded-xl shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-lg">Add Contact</h3>
              <button
                type="button"
                onClick={() => {
                  setShowAdd(false);
                  setAddError(null);
                }}
                title="Close"
                aria-label="Close add contact dialog"
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {addError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {addError}
              </div>
            )}
            <form onSubmit={handleAddContact} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="First Name"
                  aria-label="First Name"
                  value={newContact.firstName}
                  onChange={(e) => setNewContact({ ...newContact, firstName: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  required
                />
                <input
                  type="text"
                  placeholder="Last Name (optional)"
                  aria-label="Last Name"
                  value={newContact.lastName}
                  onChange={(e) => setNewContact({ ...newContact, lastName: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <input
                type="email"
                placeholder="Email"
                aria-label="Email"
                value={newContact.email}
                onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <input
                type="tel"
                placeholder="Phone"
                aria-label="Phone"
                value={newContact.phone}
                onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={newContact.isLead}
                  onChange={(e) => setNewContact({ ...newContact, isLead: e.target.checked })}
                />
                Create as lead (adds to pipeline)
              </label>
              <button
                type="submit"
                disabled={adding}
                title={adding ? 'Saving contact...' : 'Create contact'}
                className="w-full bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {adding ? 'Adding...' : 'Add Contact'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingContact && editingContact.id && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit contact"
            className="bg-surface rounded-xl shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-lg">Edit Contact</h3>
              <button
                type="button"
                onClick={() => {
                  setEditingContact(null);
                  setEditError(null);
                }}
                title="Close"
                aria-label="Close edit contact dialog"
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {editError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {editError}
              </div>
            )}
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <input
                type="text"
                placeholder="First Name"
                aria-label="First Name"
                value={editingContact.firstName}
                onChange={(e) => setEditingContact({ ...editingContact, firstName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <input
                type="text"
                placeholder="Last Name (optional)"
                aria-label="Last Name"
                value={editingContact.lastName ?? ''}
                onChange={(e) => setEditingContact({ ...editingContact, lastName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                aria-label="Email"
                value={editingContact.email || ''}
                onChange={(e) => setEditingContact({ ...editingContact, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <input
                type="tel"
                placeholder="Phone"
                aria-label="Phone"
                value={editingContact.phone || ''}
                onChange={(e) => setEditingContact({ ...editingContact, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <button
                type="submit"
                disabled={savingEdit}
                title={savingEdit ? 'Saving changes...' : 'Save contact changes'}
                className="w-full bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-surface border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 hidden md:table-cell">Contact</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 hidden lg:table-cell">Tags</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 hidden sm:table-cell">Source</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                    Loading contacts...
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center">
                    <div role="alert" className="inline-flex flex-col items-center gap-2 text-sm text-red-700">
                      <span className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4" /> {loadError}
                      </span>
                      <button
                        type="button"
                        onClick={() => mutate()}
                        title="Retry loading contacts"
                        className="px-3 py-1.5 rounded-lg border border-red-300 bg-white text-red-700 hover:bg-red-50 font-medium"
                      >
                        Retry
                      </button>
                    </div>
                  </td>
                </tr>
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-500">
                    {hasActiveFilters ? (
                      <>
                        No contacts match your filters.{' '}
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          title="Clear search and status filters"
                          className="text-blue-600 hover:underline font-medium"
                        >
                          Clear filters
                        </button>
                      </>
                    ) : (
                      <>
                        No contacts yet.{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setImportError(null);
                            setShowImport(true);
                          }}
                          title="Import contacts from CSV"
                          className="text-blue-600 hover:underline"
                        >
                          Import your first contacts?
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                contacts.map((contact) => {
                  const lead = contact.lead ?? contact.leads?.[0] ?? null;
                  const isLead = Boolean(contact.isLead ?? lead != null);
                  const displayName = getDisplayName(contact);
                  const tagNames = getTagNames(contact.tags);
                  const stageColor = lead?.stage?.color || '#2563eb';

                  return (
                    <tr key={contact.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3">
                        <div>
                          <Link
                            href={`/contacts/${encodeURIComponent(contact.id)}`}
                            className="font-medium text-gray-900 hover:text-blue-600 hover:underline"
                          >
                            {displayName}
                          </Link>
                          {isLead && lead?.stage && (
                            <span
                              className="inline-block mt-0.5 ml-2 px-2 py-0.5 rounded-full text-xs font-medium"
                              style={{
                                backgroundColor: `${stageColor}20`,
                                color: stageColor,
                              }}
                            >
                              {lead.stage.name}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <div className="space-y-0.5 text-gray-600">
                          {contact.email && (
                            <div className="flex items-center gap-1">
                              <Mail className="w-3 h-3" /> {contact.email}
                            </div>
                          )}
                          {contact.phone && (
                            <div className="flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {contact.phone}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        {tagNames.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {tagNames.map((tagName) => (
                              <span
                                key={tagName}
                                className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs"
                              >
                                {tagName}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isLead && lead ? (
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                              LEAD_STATUS_COLORS[lead.status] || 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {lead.status.replace(/_/g, ' ')}
                          </span>
                        ) : isLead ? (
                          <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
                            Lead
                          </span>
                        ) : (
                          <span className="text-gray-400 text-xs">Contact</span>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell text-gray-600 text-sm">
                        {contact.source || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {confirmDeleteId === contact.id ? (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(contact)}
                              disabled={!canDeleteContact || deletingId === contact.id}
                              title={`Confirm deleting ${displayName}`}
                              aria-label={`Confirm deleting ${displayName}`}
                              className="px-2 py-1 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                            >
                              {deletingId === contact.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={deletingId === contact.id}
                              title="Cancel delete"
                              aria-label={`Cancel deleting ${displayName}`}
                              className="px-2 py-1 rounded border border-gray-300 text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditError(null);
                                setEditingContact({
                                  ...contact,
                                  lastName: contact.lastName ?? '',
                                });
                              }}
                              title={`Edit ${displayName}`}
                              aria-label={`Edit ${displayName}`}
                              className="p-1 text-gray-400 hover:text-gray-600"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(contact)}
                              disabled={!canDeleteContact || meLoading}
                              title={
                                !canDeleteContact || meLoading
                                  ? deleteDisabledReason
                                  : `Delete ${displayName}`
                              }
                              aria-label={`Delete ${displayName}`}
                              className="p-1 text-gray-400 hover:text-red-600 disabled:opacity-40 disabled:hover:text-gray-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loadError && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
            <p className="text-sm text-gray-600">
              Showing {((pagination.page - 1) * pagination.limit) + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
            </p>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1}
                title={pagination.page <= 1 ? 'Already on first page' : 'Previous page'}
                aria-label="Previous page"
                className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={pagination.page >= pagination.totalPages}
                title={pagination.page >= pagination.totalPages ? 'Already on last page' : 'Next page'}
                aria-label="Next page"
                className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
