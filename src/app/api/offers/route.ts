import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import {
  parseOfferCreate,
  parseOfferStatusStrict,
} from '@/lib/crm/validate';

export async function GET(request: NextRequest) {
  const auth = await requirePermission('properties', 'read');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  const { searchParams } = new URL(request.url);
  const propertyId = searchParams.get('propertyId')?.trim() || null;
  const rawStatus = searchParams.get('status');
  let status: string | null = null;
  if (rawStatus !== null && rawStatus !== '') {
    const parsedStatus = parseOfferStatusStrict(rawStatus);
    if (!parsedStatus.ok) {
      return NextResponse.json({ error: parsedStatus.error }, { status: 400 });
    }
    status = parsedStatus.value;
  }
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25', 10) || 25));

  const where: Record<string, unknown> = {
    brokerageId: session.brokerageId,
  };
  if (propertyId) where.propertyId = propertyId;
  if (status) where.status = status;

  try {
    const [offers, total] = await Promise.all([
      prisma.offer.findMany({
        where,
        include: {
          property: { select: { id: true, address: true, city: true, state: true, listPrice: true, status: true } },
          contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.offer.count({ where }),
    ]);

    return NextResponse.json({
      offers,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Error fetching offers:', error);
    return NextResponse.json({ error: 'Failed to fetch offers' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('properties', 'create');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseOfferCreate(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const {
    propertyId,
    contactId,
    amount,
    terms,
    status,
    counterAmount,
    counterTerms,
    offeredAt: offeredWhen,
  } = parsed.value;

  try {
    // Ownership check: the property must belong to this session's brokerage.
    const property = await prisma.property.findFirst({
      where: { id: propertyId, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!property) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }

    if (contactId) {
      // Contact is tenant-scoped (no brokerageId column). Resolve the brokerage's
      // tenant first, then verify the contact belongs to the same tenant.
      const brokerage = await prisma.brokerage.findUnique({
        where: { id: session.brokerageId },
        select: { tenantId: true },
      });
      const contact = brokerage
        ? await prisma.contact.findFirst({
            where: { id: contactId, tenantId: brokerage.tenantId },
            select: { id: true },
          })
        : null;
      if (!contact) {
        return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
      }
    }

    const offer = await prisma.offer.create({
      data: {
        brokerageId: session.brokerageId,
        propertyId,
        contactId,
        amount,
        terms,
        status,
        counterAmount,
        counterTerms,
        offeredAt: offeredWhen,
      },
      include: {
        property: { select: { id: true, address: true, city: true, state: true, listPrice: true, status: true } },
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
    return NextResponse.json({ offer }, { status: 201 });
  } catch (error) {
    console.error('Error creating offer:', error);
    return NextResponse.json({ error: 'Failed to create offer' }, { status: 500 });
  }
}
