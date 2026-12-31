import { timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { applyListingStatusChange } from '@/lib/listing-sync';

function safeSecretEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Real-time MLS / Realcomp status push.
 *
 * Configure your MLS provider to POST here whenever a listing status changes:
 *
 *   POST /api/webhooks/mls
 *   Header: x-mls-secret: <MLS_WEBHOOK_SECRET>
 *   Body: { "mlsNumber": "12345", "status": "Expired" }
 *         or { "address": "123 Main St", "city": "Detroit", "status": "Active" }
 *
 * This updates the property + linked lead, writes the audit log, and fires
 * `listing_status_changed` workflows — in real time.
 */
export async function POST(request: NextRequest) {
  try {
    const secret = process.env.MLS_WEBHOOK_SECRET;
    let scopedBrokerageId: string | undefined;
    if (secret) {
      const provided = request.headers.get('x-mls-secret');
      if (!provided || !safeSecretEqual(provided, secret)) {
        return NextResponse.json({ error: 'Invalid webhook secret' }, { status: 401 });
      }
    } else {
      // Fail closed when MLS_WEBHOOK_SECRET is not configured: allow only authenticated
      // brokerage users with property update permission rather than accepting anonymous writes.
      const auth = await requirePermission('properties', 'update');
      if (auth instanceof NextResponse) return auth;
      scopedBrokerageId = auth.session.brokerageId;
    }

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

    const mlsNumber = typeof payload.mlsNumber === 'string' ? payload.mlsNumber.trim() : undefined;
    const address = typeof payload.address === 'string' ? payload.address.trim() : undefined;
    const city = typeof payload.city === 'string' ? payload.city.trim() : undefined;
    const propertyId = typeof payload.propertyId === 'string' ? payload.propertyId.trim() : undefined;
    const status = typeof payload.status === 'string' ? payload.status.trim() : '';

    if (!status) {
      return NextResponse.json({ error: 'status is required' }, { status: 400 });
    }
    if (!mlsNumber && !propertyId && !address) {
      return NextResponse.json(
        { error: 'mlsNumber, propertyId, or address is required' },
        { status: 400 }
      );
    }

    // Resolve to a property id when only an address was provided.
    let resolvedPropertyId = propertyId;
    if (!resolvedPropertyId && address) {
      const match = await prisma.property.findFirst({
        where: {
          ...(scopedBrokerageId ? { brokerageId: scopedBrokerageId } : {}),
          address: { contains: address },
          ...(city ? { city: { contains: city } } : {}),
        },
        select: { id: true },
      });
      resolvedPropertyId = match?.id;
      if (!resolvedPropertyId) {
        return NextResponse.json(
          { error: `No property found matching address "${address}"` },
          { status: 404 }
        );
      }
    }

    const provider = typeof payload.provider === 'string' ? payload.provider.trim() : undefined;
    const source =
      typeof payload.source === 'string' && payload.source.trim()
        ? payload.source.trim()
        : provider
          ? `webhook:${provider}`
          : 'webhook';

    const result = await applyListingStatusChange({
      propertyId: resolvedPropertyId,
      mlsNumber: mlsNumber || undefined,
      brokerageId: scopedBrokerageId,
      newRawStatus: status,
      source,
      rawPayload: payload,
    });

    return NextResponse.json({ ...result, provider: 'mls-webhook' });
  } catch (error) {
    console.error('MLS webhook processing error:', error);
    return NextResponse.json({ error: 'Failed to process MLS webhook' }, { status: 500 });
  }
}
