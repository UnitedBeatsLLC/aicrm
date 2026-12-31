import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { applyListingStatusChange, syncAllListings } from '@/lib/listing-sync';
import { getListingProvider, listConfiguredProviders } from '@/lib/listing-providers';
import { LISTING_STATUS_META } from '@/lib/listing-status';

/** Live reporting: recent status changes + current listing-status breakdown. */
export async function GET() {
  const auth = await requirePermission('properties', 'read');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  const brokerageId = session.brokerageId;

  try {
    const [log, counts, listings] = await Promise.all([
      prisma.listingStatusLog.findMany({
        where: { brokerageId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.property.groupBy({
        by: ['status'],
        where: { brokerageId },
        _count: true,
      }),
      prisma.property.findMany({
        where: { brokerageId },
        select: { id: true, address: true, city: true, mlsNumber: true, status: true, lastSyncedAt: true },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    return NextResponse.json({
      log,
      totalListings: listings.length,
      listings,
      providers: listConfiguredProviders(),
      byStatus: counts.map((c) => ({
        status: c.status,
        count: c._count,
        meta: LISTING_STATUS_META.find((m) => m.value === c.status),
      })),
    });
  } catch (error) {
    console.error('Error fetching listing sync status:', error);
    return NextResponse.json({ error: 'Failed to fetch listing status' }, { status: 500 });
  }
}

/**
 * Manual sync.
 *   POST { propertyId, status }  → manually correct a listing's status
 *   POST { syncAll: true }        → poll the configured MLS provider for every listing
 */
export async function POST(request: NextRequest) {
  const auth = await requirePermission('properties', 'manage');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
  }
  const payload = body as Record<string, unknown>;

  try {
    // Test a provider connection: POST { testProvider, mlsNumber }
    if (payload.testProvider !== undefined) {
      if (typeof payload.testProvider !== 'string' || !payload.testProvider.trim()) {
        return NextResponse.json({ error: 'testProvider must be a non-empty string' }, { status: 400 });
      }
      if (typeof payload.mlsNumber !== 'string' || !payload.mlsNumber.trim()) {
        return NextResponse.json({ error: 'mlsNumber must be a non-empty string' }, { status: 400 });
      }
      const provider = getListingProvider(payload.testProvider.trim());
      if (provider.id === 'none') {
        return NextResponse.json({ error: `Provider "${payload.testProvider.trim()}" is not configured` }, { status: 400 });
      }
      const mlsNumber = payload.mlsNumber.trim();
      const raw = await provider.fetchStatus(mlsNumber);
      return NextResponse.json({ provider: provider.id, mlsNumber, status: raw, ok: raw != null });
    }

    if (payload.syncAll === true) {
      const summary = await syncAllListings(session.brokerageId);
      return NextResponse.json(summary);
    }

    const propertyId = typeof payload.propertyId === 'string' ? payload.propertyId.trim() : '';
    const status = typeof payload.status === 'string' ? payload.status.trim() : '';
    if (!propertyId || !status) {
      return NextResponse.json(
        { error: 'propertyId and status are required (or pass syncAll: true)' },
        { status: 400 }
      );
    }

    const source = typeof payload.source === 'string' && payload.source.trim() ? payload.source.trim() : 'manual';
    const result = await applyListingStatusChange({
      propertyId,
      brokerageId: session.brokerageId,
      newRawStatus: status,
      source,
    });

    if (!result.changed && result.message.startsWith('Unknown listing status')) {
      return NextResponse.json({ error: result.message }, { status: 400 });
    }
    if (!result.changed && result.message.startsWith('No property found')) {
      return NextResponse.json({ error: result.message }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error syncing listings:', error);
    return NextResponse.json({ error: 'Failed to sync listings' }, { status: 500 });
  }
}
