'use client';
// L1 — Listings inventory: list view with status filter, search, and pagination.

import React, { useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import {
  Building2, Search, BedDouble, Bath, Maximize, Loader2, AlertCircle,
} from 'lucide-react';
import { LISTING_STATUS_META, listingStatusMeta } from '@/lib/listing-status';

interface Property {
  id: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  propertyType: string | null;
  listPrice: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  squareFeet: number | null;
  status: string;
  mlsNumber: string | null;
}

const fetcher = async (
  url: string
): Promise<{
  properties: Property[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> => {
  const res = await fetch(url);
  const body = (await res.json().catch(() => null)) as {
    properties?: Property[];
    pagination?: { page: number; limit: number; total: number; totalPages: number };
    error?: string;
  } | null;
  if (!res.ok) {
    throw new Error(body?.error || `Failed to load listings (${res.status})`);
  }
  return {
    properties: Array.isArray(body?.properties) ? body.properties : [],
    pagination: body?.pagination ?? { page: 1, limit: 20, total: 0, totalPages: 1 },
  };
};

function fmtPrice(n: number | null): string {
  if (n == null) return '—';
  return `$${n.toLocaleString('en-US')}`;
}

function fmtStatus(status: string): { label: string; color: string } {
  const meta = listingStatusMeta(status);
  return { label: meta.label, color: meta.color };
}

export default function ListingsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const limit = 20;

  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (search) params.set('city', search);
  if (status) params.set('status', status);

  const { data, error, isLoading, mutate } = useSWR<{
    properties: Property[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/properties?${params}`, fetcher);

  const properties = data?.properties ?? [];
  const pagination = data?.pagination;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Building2 className="w-6 h-6" /> Listings
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Property inventory synced from MLS. Filter by status or search by city.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            placeholder="Search by city…"
            aria-label="Search listings by city"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full rounded-md border pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          aria-label="Filter listings by status"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {LISTING_STATUS_META.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
        {pagination && (
          <span className="text-sm text-muted-foreground">
            {pagination.total} listing{pagination.total !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3 text-sm text-red-700">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error instanceof Error ? error.message : 'Failed to load listings.'}
          </span>
          <button
            type="button"
            onClick={() => void mutate()}
            className="rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}
      {isLoading && !error && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* List */}
      {properties.length === 0 && !isLoading && !error && (
        <p className="text-sm text-muted-foreground py-12 text-center">
          No listings found. Listings sync from MLS — check the Listing Status panel.
        </p>
      )}

      <div className="space-y-2">
        {properties.map((p) => {
          const st = fmtStatus(p.status);
          return (
            <Link key={p.id} href={`/properties/${encodeURIComponent(p.id)}`} className="flex items-center gap-4 rounded-lg border p-4 hover:bg-muted/50 transition-colors">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{p.address}</span>
                  <span
                    className="text-xs px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: st.color + '20', color: st.color }}
                  >
                    {st.label}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {p.city}, {p.state} {p.zip}
                  {typeof p.propertyType === 'string' && p.propertyType
                    ? ` · ${p.propertyType.replace(/_/g, ' ')}`
                    : ''}
                  {p.mlsNumber && <> · MLS {p.mlsNumber}</>}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                  {p.bedrooms != null && <span className="flex items-center gap-1"><BedDouble className="w-3 h-3" /> {p.bedrooms} bd</span>}
                  {p.bathrooms != null && <span className="flex items-center gap-1"><Bath className="w-3 h-3" /> {p.bathrooms} ba</span>}
                  {p.squareFeet != null && <span className="flex items-center gap-1"><Maximize className="w-3 h-3" /> {p.squareFeet.toLocaleString()} sqft</span>}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-semibold">{fmtPrice(p.listPrice)}</div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            title={page <= 1 ? 'Already on first page' : 'Go to previous page'}
            className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-50 cursor-pointer"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            title={page >= pagination.totalPages ? 'Already on last page' : 'Go to next page'}
            className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-50 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
