import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

const TRANSACTION_STATUSES = ['under_contract', 'closed', 'canceled'];

export async function GET(request: NextRequest) {
  const auth = await requirePermission('leads', 'read');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const propertyId = searchParams.get('propertyId');
  const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25') || 25));

  const where: Record<string, unknown> = {
    brokerageId: session.brokerageId,
  };
  if (status) where.status = status;
  if (propertyId) where.propertyId = propertyId;

  try {
    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          property: { select: { id: true, address: true, city: true, state: true, listPrice: true, status: true } },
          contact: { select: { id: true, firstName: true, lastName: true, email: true } },
          offer: { select: { id: true, amount: true, status: true } },
          agent: { select: { id: true, firstName: true, lastName: true, email: true } },
          milestones: {
            orderBy: { order: 'asc' },
            select: { id: true, label: true, order: true, dueDate: true, completedAt: true, createdAt: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.transaction.count({ where }),
    ]);

    return NextResponse.json({
      transactions,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Error fetching transactions:', error);
    return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('leads', 'create');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const {
    propertyId,
    contactId,
    offerId,
    agentId,
    status,
    salePrice,
    contractDate,
    closeDate,
    commissionPercent,
    commissionAmount,
    notes,
  } = body as {
    propertyId?: string | null;
    contactId?: string | null;
    offerId?: string | null;
    agentId?: string | null;
    status?: string;
    salePrice?: number | null;
    contractDate?: string | null;
    closeDate?: string | null;
    commissionPercent?: number | null;
    commissionAmount?: number | null;
    notes?: string | null;
  };

  if (status !== undefined && !TRANSACTION_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }
  if (salePrice !== undefined && salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0)) {
    return NextResponse.json({ error: 'salePrice must be a non-negative number' }, { status: 400 });
  }
  if (
    commissionPercent !== undefined &&
    commissionPercent !== null &&
    (!Number.isFinite(commissionPercent) || commissionPercent < 0)
  ) {
    return NextResponse.json({ error: 'commissionPercent must be a non-negative number' }, { status: 400 });
  }
  if (
    commissionAmount !== undefined &&
    commissionAmount !== null &&
    (!Number.isFinite(commissionAmount) || commissionAmount < 0)
  ) {
    return NextResponse.json({ error: 'commissionAmount must be a non-negative number' }, { status: 400 });
  }

  try {
    if (propertyId) {
      const property = await prisma.property.findFirst({
        where: { id: propertyId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!property) return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }
    if (offerId) {
      const offer = await prisma.offer.findFirst({
        where: { id: offerId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!offer) return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
    }
    if (contactId) {
      const brokerage = await prisma.brokerage.findUnique({
        where: { id: session.brokerageId },
        select: { tenantId: true },
      });
      if (!brokerage) return NextResponse.json({ error: 'Brokerage not found' }, { status: 404 });
      const contact = await prisma.contact.findFirst({
        where: { id: contactId, tenantId: brokerage.tenantId },
        select: { id: true },
      });
      if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    const transaction = await prisma.transaction.create({
      data: {
        brokerageId: session.brokerageId,
        agentId: agentId ?? session.agentId ?? null,
        propertyId: propertyId ?? null,
        contactId: contactId ?? null,
        offerId: offerId ?? null,
        status: status ?? 'under_contract',
        salePrice: salePrice ?? null,
        contractDate: contractDate ? new Date(contractDate) : null,
        closeDate: closeDate ? new Date(closeDate) : null,
        commissionPercent: commissionPercent ?? null,
        commissionAmount: commissionAmount ?? null,
        notes: notes ?? null,
      },
      include: {
        property: { select: { id: true, address: true, city: true, state: true, listPrice: true, status: true } },
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        offer: { select: { id: true, amount: true, status: true } },
        agent: { select: { id: true, firstName: true, lastName: true, email: true } },
        milestones: { orderBy: { order: 'asc' } },
      },
    });

    return NextResponse.json({ transaction }, { status: 201 });
  } catch (error) {
    console.error('Error creating transaction:', error);
    return NextResponse.json({ error: 'Failed to create transaction' }, { status: 500 });
  }
}
