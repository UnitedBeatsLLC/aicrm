'use client';
// L1 — Listings inventory: list view with status filter, search, and pagination.

import React, { useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import {
  Building2, Search, BedDouble, Bath, Maximize, Loader2,
} from 'lucide-react';
import { LISTING_STATUS_META, listingStatusMeta } from '@/lib/listing-status';

interface Property {
  id: string;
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
  mlsNumber: string | null;
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const STATUS_OPTIONS = ['', 'active', 'pending', 'sold', 'off_market', 'expired', 'canceled'];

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

  const { data, error, isLoading } = useSWR<{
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
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full rounded-md border pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.filter(Boolean).map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
        {pagination && (
          <span className="text-sm text-muted-foreground">
            {pagination.total} listing{pagination.total !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {error && <p className="text-sm text-red-500">Failed to load listings.</p>}
      {isLoading && (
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
            <Link key={p.id} href={`/properties/${p.id}`} className="flex items-center gap-4 rounded-lg border p-4 hover:bg-muted/50 transition-colors">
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
                  {p.city}, {p.state} {p.zip} · {p.propertyType.replace(/_/g, ' ')}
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
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
