import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

const OFFER_STATUSES = ['pending', 'countered', 'accepted', 'rejected', 'withdrawn'];

export async function GET(request: NextRequest) {
  const auth = await requirePermission('properties', 'read');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  const { searchParams } = new URL(request.url);
  const propertyId = searchParams.get('propertyId');
  const status = searchParams.get('status');
  const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25') || 25));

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

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { propertyId, contactId, amount, terms, status, counterAmount, counterTerms, offeredAt } = body as {
    propertyId?: string;
    contactId?: string | null;
    amount?: number;
    terms?: string | null;
    status?: string;
    counterAmount?: number | null;
    counterTerms?: string | null;
    offeredAt?: string | null;
  };

  if (!propertyId) {
    return NextResponse.json({ error: 'propertyId is required' }, { status: 400 });
  }
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: 'amount must be a positive number' }, { status: 400 });
  }
  if (status !== undefined && !OFFER_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  // Ownership check: the property must belong to this session's brokerage.
  const property = await prisma.property.findUnique({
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

  let offeredWhen: Date | null = null;
  if (offeredAt) {
    offeredWhen = new Date(offeredAt);
    if (Number.isNaN(offeredWhen.getTime())) {
      return NextResponse.json({ error: 'Invalid offeredAt' }, { status: 400 });
    }
  }

  try {
    const offer = await prisma.offer.create({
      data: {
        brokerageId: session.brokerageId,
        propertyId,
        contactId: contactId || null,
        amount,
        terms: terms || null,
        status: status ?? 'pending',
        counterAmount: counterAmount ?? null,
        counterTerms: counterTerms ?? null,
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
