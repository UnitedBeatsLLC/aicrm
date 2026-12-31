'use client';
// L1 — Listing detail: full property record with status history, images, agent.

import React from 'react';
import useSWR from 'swr';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Building2, BedDouble, Bath, Maximize, Ruler, Calendar,
  MapPin, User, Loader2, Image as ImageIcon, AlertCircle,
} from 'lucide-react';
import { listingStatusMeta } from '@/lib/listing-status';

interface StatusLog {
  id: string;
  previousStatus: string | null;
  newStatus: string;
  source: string;
  createdAt: string;
}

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
  lotSize: number | null;
  yearBuilt: number | null;
  description: string | null;
  status: string;
  mlsStatus: string | null;
  mlsNumber: string | null;
  mlsProvider: string | null;
  source: string | null;
  lastSyncedAt: string | null;
  listedDate: string | null;
  soldDate: string | null;
  soldPrice: number | null;
  createdAt: string;
  listingAgent: { id: string; user: { name: string | null; email: string | null } } | null;
  images: { id: string; url: string; caption: string | null }[];
  statusLogs: StatusLog[];
}

class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const fetcher = async (url: string): Promise<{ property?: Property }> => {
  const res = await fetch(url);
  const body = (await res.json().catch(() => null)) as { property?: Property; error?: string } | null;
  if (!res.ok) {
    throw new HttpError(body?.error || `Failed to load listing (${res.status})`, res.status);
  }
  return body ?? {};
};

function safeImageUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

function fmtPrice(n: number | null): string {
  if (n == null) return '—';
  return `$${n.toLocaleString('en-US')}`;
}

function fmtDate(s: string | null): string {
  if (!s) return '—';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

function fmtDateTime(s: string | null): string {
  if (!s) return '—';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="text-muted-foreground mt-0.5">{icon}</span>
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-sm font-medium">{value}</div>
      </div>
    </div>
  );
}

export default function PropertyDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const { data, error, isLoading, mutate } = useSWR<{ property?: Property }>(
    id ? `/api/properties/${encodeURIComponent(id)}` : null,
    fetcher,
  );

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex items-center justify-center text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading listing…
      </div>
    );
  }

  if (error) {
    const isNotFound = error instanceof HttpError && error.status === 404;
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-3">
        <div role="alert" className="inline-flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{isNotFound ? 'Listing not found.' : error instanceof Error ? error.message : 'Failed to load listing.'}</span>
        </div>
        <div className="flex items-center justify-center gap-3">
          {!isNotFound && (
            <button
              type="button"
              onClick={() => void mutate()}
              className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer"
            >
              Retry
            </button>
          )}
          <Link href="/properties" className="text-sm text-primary underline">
            Back to listings
          </Link>
        </div>
      </div>
    );
  }

  if (!data?.property) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="text-muted-foreground">Listing not found.</p>
        <Link href="/properties" className="text-sm text-primary underline mt-2 inline-block">
          Back to listings
        </Link>
      </div>
    );
  }

  const p = data.property;
  const meta = listingStatusMeta(p.status);
  const agent = p.listingAgent?.user;
  const images = Array.isArray(p.images) ? p.images : [];
  const statusLogs = Array.isArray(p.statusLogs) ? p.statusLogs : [];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <Link
        href="/properties"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="w-4 h-4" /> Back to listings
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Building2 className="w-6 h-6" /> {p.address}
          </h1>
          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            {p.city}, {p.state} {p.zip}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <span
            className="rounded-full px-3 py-1 text-xs font-medium border"
            style={{ color: meta.color, borderColor: meta.color }}
            title={p.mlsStatus ? `MLS status: ${p.mlsStatus}` : undefined}
          >
            {meta.label}
          </span>
          <Link
            href="/offers"
            className="text-xs text-primary underline underline-offset-2 hover:text-primary/80"
          >
            View offers
          </Link>
        </div>
      </div>

      {/* Price */}
      <div className="rounded-lg border p-4">
        <div className="text-2xl font-semibold">{fmtPrice(p.listPrice)}</div>
        {p.soldPrice != null && (
          <div className="text-sm text-muted-foreground mt-1">
            Sold {fmtDate(p.soldDate)} for {fmtPrice(p.soldPrice)}
          </div>
        )}
      </div>

      {/* Key facts */}
      <div className="rounded-lg border p-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Fact icon={<BedDouble className="w-4 h-4" />} label="Bedrooms" value={p.bedrooms != null ? String(p.bedrooms) : '—'} />
        <Fact icon={<Bath className="w-4 h-4" />} label="Bathrooms" value={p.bathrooms != null ? String(p.bathrooms) : '—'} />
        <Fact icon={<Maximize className="w-4 h-4" />} label="Square feet" value={p.squareFeet != null ? p.squareFeet.toLocaleString('en-US') : '—'} />
        <Fact icon={<Ruler className="w-4 h-4" />} label="Lot size" value={p.lotSize != null ? `${p.lotSize.toLocaleString('en-US')} sqft` : '—'} />
        <Fact icon={<Calendar className="w-4 h-4" />} label="Year built" value={p.yearBuilt != null ? String(p.yearBuilt) : '—'} />
        <Fact
          icon={<Building2 className="w-4 h-4" />}
          label="Property type"
          value={typeof p.propertyType === 'string' && p.propertyType ? p.propertyType.replace(/_/g, ' ') : '—'}
        />
      </div>

      {/* Images */}
      {images.length > 0 ? (
        <div className="rounded-lg border p-4">
          <h2 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-1">
            <ImageIcon className="w-4 h-4" /> Photos ({images.length})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {images.map((img) => {
              const safeSrc = safeImageUrl(img.url);
              return (
                <div key={img.id} className="rounded-md overflow-hidden border aspect-video bg-muted flex items-center justify-center">
                  {safeSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={safeSrc} alt={img.caption ?? p.address} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs text-muted-foreground p-2 text-center">{img.caption ?? 'Invalid image URL'}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border p-4 text-sm text-muted-foreground flex items-center gap-2">
          <ImageIcon className="w-4 h-4" /> No photos on this listing.
        </div>
      )}

      {/* Description */}
      {p.description && (
        <div className="rounded-lg border p-4">
          <h2 className="text-sm font-medium text-muted-foreground mb-2">Description</h2>
          <p className="text-sm whitespace-pre-wrap">{p.description}</p>
        </div>
      )}

      {/* MLS + source */}
      <div className="rounded-lg border p-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Fact icon={<Building2 className="w-4 h-4" />} label="MLS number" value={p.mlsNumber ?? '—'} />
        <Fact icon={<Building2 className="w-4 h-4" />} label="MLS provider" value={p.mlsProvider ?? '—'} />
        <Fact icon={<Building2 className="w-4 h-4" />} label="Source" value={p.source ?? '—'} />
        <Fact icon={<Calendar className="w-4 h-4" />} label="Listed" value={fmtDate(p.listedDate)} />
        <Fact icon={<Calendar className="w-4 h-4" />} label="Last synced" value={fmtDateTime(p.lastSyncedAt)} />
        <Fact icon={<User className="w-4 h-4" />} label="Listing agent" value={agent?.name ?? agent?.email ?? '—'} />
      </div>

      {/* Status history */}
      <div className="rounded-lg border p-4">
        <h2 className="text-sm font-medium text-muted-foreground mb-3">Status history</h2>
        {statusLogs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No status changes recorded.</p>
        ) : (
          <ul className="space-y-2">
            {statusLogs.map((log) => {
              const lm = listingStatusMeta(log.newStatus);
              return (
                <li key={log.id} className="flex items-center gap-3 text-sm">
                  <span className="text-xs text-muted-foreground w-32 shrink-0">{fmtDateTime(log.createdAt)}</span>
                  {log.previousStatus && (
                    <>
                      <span className="text-muted-foreground">{listingStatusMeta(log.previousStatus).label}</span>
                      <span className="text-muted-foreground">→</span>
                    </>
                  )}
                  <span style={{ color: lm.color }} className="font-medium">{lm.label}</span>
                  <span className="text-xs text-muted-foreground">via {log.source}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
