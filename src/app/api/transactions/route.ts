import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import {
  parseTransactionCreate,
  parseTransactionStatusStrict,
} from '@/lib/crm/validate';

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
  if (status) {
    const parsedStatus = parseTransactionStatusStrict(status);
    if (!parsedStatus.ok) {
      return NextResponse.json({ error: parsedStatus.error }, { status: 400 });
    }
    where.status = parsedStatus.value;
  }
  if (propertyId && propertyId.trim()) where.propertyId = propertyId.trim();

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseTransactionCreate(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const input = parsed.value;

  try {
    if (input.propertyId) {
      const property = await prisma.property.findFirst({
        where: { id: input.propertyId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!property) return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }

    if (input.offerId) {
      const offer = await prisma.offer.findFirst({
        where: { id: input.offerId, brokerageId: session.brokerageId },
        select: { id: true, propertyId: true },
      });
      if (!offer) return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
      if (input.propertyId && offer.propertyId !== input.propertyId) {
        return NextResponse.json(
          { error: 'Offer does not belong to the selected property' },
          { status: 400 }
        );
      }
    }

    if (input.contactId) {
      const brokerage = await prisma.brokerage.findUnique({
        where: { id: session.brokerageId },
        select: { tenantId: true },
      });
      if (!brokerage) return NextResponse.json({ error: 'Brokerage not found' }, { status: 404 });
      const contact = await prisma.contact.findFirst({
        where: { id: input.contactId, tenantId: brokerage.tenantId },
        select: { id: true },
      });
      if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    // Transaction.agentId references legacy AgentProfile (not Agent).
    let resolvedAgentProfileId: string | null = null;
    if (input.agentId) {
      const agentProfile = await prisma.agentProfile.findFirst({
        where: { id: input.agentId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!agentProfile) {
        return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
      }
      resolvedAgentProfileId = agentProfile.id;
    } else if (session.userId) {
      const fallbackProfile = await prisma.agentProfile.findFirst({
        where: { userId: session.userId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      resolvedAgentProfileId = fallbackProfile?.id ?? null;
    }

    const transaction = await prisma.transaction.create({
      data: {
        brokerageId: session.brokerageId,
        agentId: resolvedAgentProfileId,
        propertyId: input.propertyId,
        contactId: input.contactId,
        offerId: input.offerId,
        status: input.status,
        salePrice: input.salePrice,
        contractDate: input.contractDate,
        closeDate: input.closeDate,
        commissionPercent: input.commissionPercent,
        commissionAmount: input.commissionAmount,
        notes: input.notes,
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
