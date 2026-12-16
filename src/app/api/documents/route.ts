import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

const DOCUMENT_STATUSES = ['draft', 'sent', 'signed', 'declined', 'expired'];
const DOCUMENT_KINDS = ['contract', 'disclosure', 'addendum', 'other'];

export async function GET(request: NextRequest) {
  const auth = await requirePermission('leads', 'read');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const kind = searchParams.get('kind');
  const transactionId = searchParams.get('transactionId');
  const propertyId = searchParams.get('propertyId');
  const contactId = searchParams.get('contactId');
  const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25') || 25));

  const where: Record<string, unknown> = {
    brokerageId: session.brokerageId,
  };
  if (status) where.status = status;
  if (kind) where.kind = kind;
  if (transactionId) where.transactionId = transactionId;
  if (propertyId) where.propertyId = propertyId;
  if (contactId) where.contactId = contactId;

  try {
    const [documents, total] = await Promise.all([
      prisma.document.findMany({
        where,
        include: {
          property: { select: { id: true, address: true, city: true, state: true } },
          contact: { select: { id: true, firstName: true, lastName: true, email: true } },
          transaction: { select: { id: true, status: true, salePrice: true } },
          agent: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.document.count({ where }),
    ]);

    return NextResponse.json({
      documents,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Error fetching documents:', error);
    return NextResponse.json({ error: 'Failed to fetch documents' }, { status: 500 });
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

  const { name, kind, status, notes, contactId, propertyId, transactionId, agentId } = body as {
    name?: string;
    kind?: string;
    status?: string;
    notes?: string | null;
    contactId?: string | null;
    propertyId?: string | null;
    transactionId?: string | null;
    agentId?: string | null;
  };

  if (!name || typeof name !== 'string' || !name.trim()) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }
  if (kind !== undefined && !DOCUMENT_KINDS.includes(kind)) {
    return NextResponse.json({ error: 'Invalid kind' }, { status: 400 });
  }
  if (status !== undefined && !DOCUMENT_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  try {
    if (propertyId) {
      const property = await prisma.property.findFirst({
        where: { id: propertyId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!property) return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }
    if (transactionId) {
      const tx = await prisma.transaction.findFirst({
        where: { id: transactionId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!tx) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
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

    const initialStatus = status ?? 'draft';
    const document = await prisma.document.create({
      data: {
        brokerageId: session.brokerageId,
        agentId: agentId ?? session.agentId ?? null,
        contactId: contactId ?? null,
        propertyId: propertyId ?? null,
        transactionId: transactionId ?? null,
        name: name.trim(),
        kind: kind ?? 'other',
        status: initialStatus,
        notes: notes ?? null,
        sentAt: initialStatus === 'sent' ? new Date() : null,
        signedAt: initialStatus === 'signed' ? new Date() : null,
      },
      include: {
        property: { select: { id: true, address: true, city: true, state: true } },
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        transaction: { select: { id: true, status: true, salePrice: true } },
        agent: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    console.error('Error creating document:', error);
    return NextResponse.json({ error: 'Failed to create document' }, { status: 500 });
  }
}
