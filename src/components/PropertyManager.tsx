'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { Plus, Home, MapPin, DollarSign, BedDouble, Bath, Trash2 } from 'lucide-react';
import { LISTING_STATUS_META } from '@/lib/listing-status';

interface Property {
  id: string;
  mlsNumber: string | null;
  address: string;
  city: string;
  state: string;
  zip: string;
  propertyType: string;
  listPrice: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  squareFeet: number | null;
  status: string;
  listingAgent?: { id: string; user: { name: string | null; email: string } } | null;
}

interface PropertyResponse {
  properties: Property[];
  pagination: { total: number; page: number; totalPages: number };
}

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((body as { error?: string })?.error || 'Failed to load properties.');
  }
  return body;
};

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  pending: 'bg-yellow-100 text-yellow-700',
  sold: 'bg-blue-100 text-blue-700',
  off_market: 'bg-gray-100 text-gray-600',
  expired: 'bg-red-100 text-red-700',
  canceled: 'bg-red-100 text-red-700',
  unconditional_withdraw: 'bg-purple-100 text-purple-700',
  conditional_withdraw: 'bg-purple-100 text-purple-700',
};

export default function PropertyManager() {
  const { data, error, isLoading, mutate } = useSWR<PropertyResponse>(
    '/api/properties?limit=50',
    fetcher
  );
  const { data: contactsData } = useSWR<{
    contacts: { id: string; firstName: string; lastName: string | null }[];
  }>('/api/contacts?limit=100', fetcher);
  const { data: syncData } = useSWR<{
    providers: { id: string; name: string; type: string }[];
  }>('/api/listings/sync', fetcher);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    address: '',
    city: '',
    state: '',
    zip: '',
    mlsNumber: '',
    mlsProvider: '',
    propertyType: 'single_family',
    listPrice: '',
    bedrooms: '',
    bathrooms: '',
    squareFeet: '',
    status: 'active',
    contactId: '',
  });

  const contacts = Array.isArray(contactsData?.contacts) ? contactsData.contacts : [];
  const providers = Array.isArray(syncData?.providers) ? syncData.providers : [];

  const properties = Array.isArray(data?.properties) ? data.properties : [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);

    const parseOptionalNum = (raw: string, parseFn: (s: string) => number, label: string) => {
      if (raw.trim() === '') return { ok: true as const, value: null };
      const n = parseFn(raw);
      if (!Number.isFinite(n) || n < 0) {
        return { ok: false as const, error: `${label} must be a valid non-negative number.` };
      }
      return { ok: true as const, value: n };
    };

    const listPrice = parseOptionalNum(form.listPrice, parseFloat, 'List price');
    if (!listPrice.ok) { setActionError(listPrice.error); return; }
    const bedrooms = parseOptionalNum(form.bedrooms, (s) => parseInt(s, 10), 'Bedrooms');
    if (!bedrooms.ok) { setActionError(bedrooms.error); return; }
    const bathrooms = parseOptionalNum(form.bathrooms, parseFloat, 'Bathrooms');
    if (!bathrooms.ok) { setActionError(bathrooms.error); return; }
    const squareFeet = parseOptionalNum(form.squareFeet, (s) => parseInt(s, 10), 'Square feet');
    if (!squareFeet.ok) { setActionError(squareFeet.error); return; }

    setSubmitting(true);
    try {
      const res = await fetch('/api/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          mlsNumber: form.mlsNumber.trim() || null,
          mlsProvider: form.mlsProvider || null,
          contactId: form.contactId || null,
          listPrice: listPrice.value,
          bedrooms: bedrooms.value,
          bathrooms: bathrooms.value,
          squareFeet: squareFeet.value,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError((body as { error?: string })?.error || 'Failed to create property.');
        return;
      }
      setShowForm(false);
      setForm({
        address: '', city: '', state: '', zip: '', mlsNumber: '', mlsProvider: '', propertyType: 'single_family',
        listPrice: '', bedrooms: '', bathrooms: '', squareFeet: '', status: 'active', contactId: '',
      });
      mutate();
    } catch {
      setActionError('Network error while creating property.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setActionError(null);
    setDeletingId(id);
    try {
      const res = await fetch(`/api/properties/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError((body as { error?: string })?.error || 'Failed to delete property.');
        return;
      }
      setConfirmDeleteId(null);
      mutate();
    } catch {
      setActionError('Network error while deleting property.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">
          Properties ({data?.pagination?.total ?? properties.length})
        </h2>
        <button
          type="button"
          onClick={() => {
            setActionError(null);
            setShowForm(true);
          }}
          className="flex items-center gap-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Add Property
        </button>
      </div>

      {actionError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-medium underline hover:no-underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {showForm && (
        <div className="bg-surface border border-gray-200 rounded-xl p-4">
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Street Address"
                aria-label="Street Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <input
                type="text"
                placeholder="City"
                aria-label="City"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <input
                type="text"
                placeholder="State"
                aria-label="State"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <input
                type="text"
                placeholder="ZIP"
                aria-label="ZIP code"
                value={form.zip}
                onChange={(e) => setForm({ ...form, zip: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <input
                type="text"
                placeholder="MLS Number (for auto status sync)"
                aria-label="MLS Number"
                value={form.mlsNumber}
                onChange={(e) => setForm({ ...form, mlsNumber: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <select
                value={form.mlsProvider}
                onChange={(e) => setForm({ ...form, mlsProvider: e.target.value })}
                aria-label="MLS provider"
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="">MLS provider (auto-detect)</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={form.propertyType}
                onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
                aria-label="Property type"
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="single_family">Single Family</option>
                <option value="condo">Condo</option>
                <option value="multi_family">Multi-Family</option>
                <option value="land">Land</option>
                <option value="commercial">Commercial</option>
              </select>
              <input
                type="number"
                min="0"
                placeholder="List Price"
                aria-label="List Price"
                value={form.listPrice}
                onChange={(e) => setForm({ ...form, listPrice: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <input
                type="number"
                min="0"
                placeholder="Bedrooms"
                aria-label="Bedrooms"
                value={form.bedrooms}
                onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <input
                type="number"
                min="0"
                step="0.5"
                placeholder="Bathrooms"
                aria-label="Bathrooms"
                value={form.bathrooms}
                onChange={(e) => setForm({ ...form, bathrooms: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <input
                type="number"
                min="0"
                placeholder="Square Feet"
                aria-label="Square Feet"
                value={form.squareFeet}
                onChange={(e) => setForm({ ...form, squareFeet: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                aria-label="Listing status"
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                {LISTING_STATUS_META.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                value={form.contactId}
                onChange={(e) => setForm({ ...form, contactId: e.target.value })}
                aria-label="Link a contact or lead"
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="">Link a contact/lead (optional)</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.firstName} {c.lastName ?? ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? 'Adding...' : 'Add Property'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <div className="text-center text-gray-400 py-8">Loading properties...</div>
      ) : error ? (
        <div role="alert" className="text-center py-8 space-y-2">
          <p className="text-sm text-red-600">{(error as Error).message}</p>
          <button
            type="button"
            onClick={() => mutate()}
            className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Retry
          </button>
        </div>
      ) : properties.length === 0 ? (
        <div className="bg-surface rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          No properties yet. Add your first listing.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {properties.map((p) => (
            <div
              key={p.id}
              className="bg-surface border border-gray-200 rounded-xl p-4 hover:shadow-md transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Home className="w-5 h-5 text-blue-500" />
                  <span className={`px-2 py-0.5 rounded-full text-xs ${STATUS_COLORS[p.status] || STATUS_COLORS.off_market}`}>
                    {(p.status || 'active').replace('_', ' ')}
                  </span>
                </div>
                {confirmDeleteId === p.id ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      onClick={() => handleDelete(p.id)}
                      className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                    >
                      {deletingId === p.id ? 'Deleting...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 text-xs border border-gray-300 rounded hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setConfirmDeleteId(p.id);
                    }}
                    title={`Delete ${p.address}`}
                    aria-label={`Delete ${p.address}`}
                    className="text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="mt-3 font-semibold text-gray-900">{p.address}</p>
              <p className="text-sm text-gray-500 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {p.city}, {p.state} {p.zip}
              </p>

              <div className="mt-3 flex items-center gap-4 text-sm text-gray-600">
                {p.listPrice !== null && p.listPrice !== undefined && (
                  <span className="flex items-center gap-1 font-medium text-green-700">
                    <DollarSign className="w-3 h-3" />${p.listPrice.toLocaleString()}
                  </span>
                )}
                {p.bedrooms !== null && p.bedrooms !== undefined && (
                  <span className="flex items-center gap-1">
                    <BedDouble className="w-3 h-3" />{p.bedrooms}
                  </span>
                )}
                {p.bathrooms !== null && p.bathrooms !== undefined && (
                  <span className="flex items-center gap-1">
                    <Bath className="w-3 h-3" />{p.bathrooms}
                  </span>
                )}
                {p.squareFeet !== null && p.squareFeet !== undefined && (
                  <span>{p.squareFeet.toLocaleString()} sqft</span>
                )}
              </div>

              {p.mlsNumber && (
                <p className="mt-2 text-xs text-gray-400">MLS #{p.mlsNumber}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
