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
  if (status) {
    if (!DOCUMENT_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid status filter' }, { status: 400 });
    }
    where.status = status;
  }
  if (kind) {
    if (!DOCUMENT_KINDS.includes(kind)) {
      return NextResponse.json({ error: 'Invalid kind filter' }, { status: 400 });
    }
    where.kind = kind;
  }
  for (const [paramName, paramValue] of [
    ['transactionId', transactionId],
    ['propertyId', propertyId],
    ['contactId', contactId],
  ] as const) {
    if (paramValue) {
      if (paramValue.length > 128) {
        return NextResponse.json({ error: `Invalid ${paramName}` }, { status: 400 });
      }
      where[paramName] = paramValue;
    }
  }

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { name, kind, status, notes, contactId, propertyId, transactionId, agentId } = body as {
    name?: unknown;
    kind?: unknown;
    status?: unknown;
    notes?: unknown;
    contactId?: unknown;
    propertyId?: unknown;
    transactionId?: unknown;
    agentId?: unknown;
  };

  if (!name || typeof name !== 'string' || !name.trim() || name.trim().length > 200) {
    return NextResponse.json({ error: 'name is required (max 200 characters)' }, { status: 400 });
  }
  if (kind !== undefined && (typeof kind !== 'string' || !DOCUMENT_KINDS.includes(kind))) {
    return NextResponse.json({ error: 'Invalid kind' }, { status: 400 });
  }
  if (status !== undefined && (typeof status !== 'string' || !DOCUMENT_STATUSES.includes(status))) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }
  if (notes !== undefined && notes !== null && (typeof notes !== 'string' || notes.length > 4000)) {
    return NextResponse.json({ error: 'notes must be a string of 4000 characters or fewer' }, { status: 400 });
  }
  for (const [field, val] of [
    ['contactId', contactId],
    ['propertyId', propertyId],
    ['transactionId', transactionId],
    ['agentId', agentId],
  ] as const) {
    if (val !== undefined && val !== null && (typeof val !== 'string' || !val.trim() || val.length > 128)) {
      return NextResponse.json({ error: `Invalid ${field}` }, { status: 400 });
    }
  }

  try {
    if (propertyId && typeof propertyId === 'string') {
      const property = await prisma.property.findFirst({
        where: { id: propertyId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!property) return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }
    if (transactionId && typeof transactionId === 'string') {
      const tx = await prisma.transaction.findFirst({
        where: { id: transactionId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!tx) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }
    if (contactId && typeof contactId === 'string') {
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

    // Document.agentId references AgentProfile (not Agent).
    let resolvedAgentProfileId: string | null = null;
    if (agentId && typeof agentId === 'string') {
      const agentProfile = await prisma.agentProfile.findFirst({
        where: { id: agentId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!agentProfile) return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
      resolvedAgentProfileId = agentProfile.id;
    } else if (session.userId) {
      const fallbackProfile = await prisma.agentProfile.findFirst({
        where: { userId: session.userId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      resolvedAgentProfileId = fallbackProfile?.id ?? null;
    }

    const initialStatus = (status as string | undefined) ?? 'draft';
    const document = await prisma.document.create({
      data: {
        brokerageId: session.brokerageId,
        agentId: resolvedAgentProfileId,
        contactId: (contactId as string | null | undefined) ?? null,
        propertyId: (propertyId as string | null | undefined) ?? null,
        transactionId: (transactionId as string | null | undefined) ?? null,
        name: name.trim(),
        kind: (kind as string | undefined) ?? 'other',
        status: initialStatus,
        notes: (notes as string | null | undefined) ?? null,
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
