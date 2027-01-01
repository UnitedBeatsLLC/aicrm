import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

const DOCUMENT_STATUSES = ['draft', 'sent', 'signed', 'declined', 'expired'];
const DOCUMENT_KINDS = ['contract', 'disclosure', 'addendum', 'other'];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id } = await params;
  if (typeof id !== 'string' || !id.trim() || id.length > 128) {
    return NextResponse.json({ error: 'Invalid document id' }, { status: 400 });
  }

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

  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 200)) {
    return NextResponse.json({ error: 'name must be a non-empty string (max 200 characters)' }, { status: 400 });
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
    const existing = await prisma.document.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true, sentAt: true, signedAt: true },
    });
    if (!existing) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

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
    if (agentId !== undefined && agentId !== null && typeof agentId === 'string') {
      const agentProfile = await prisma.agentProfile.findFirst({
        where: { id: agentId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!agentProfile) return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    if (name !== undefined && typeof name === 'string') data.name = name.trim();
    if (kind !== undefined) data.kind = kind;
    if (notes !== undefined) data.notes = notes;
    if (contactId !== undefined) data.contactId = contactId;
    if (propertyId !== undefined) data.propertyId = propertyId;
    if (transactionId !== undefined) data.transactionId = transactionId;
    if (agentId !== undefined) data.agentId = agentId;
    if (status !== undefined && typeof status === 'string') {
      data.status = status;
      // sentAt stamps the transition to `sent`; signedAt stamps `signed`.
      // Both clear when the row moves back to `draft` (matches M6 send semantics).
      if (status === 'sent') {
        data.sentAt = existing.sentAt ?? new Date();
      } else if (status === 'signed') {
        data.sentAt = existing.sentAt ?? new Date();
        data.signedAt = existing.signedAt ?? new Date();
      } else if (status === 'draft') {
        data.sentAt = null;
        data.signedAt = null;
      }
    }

    const document = await prisma.document.update({
      where: { id },
      data,
      include: {
        property: { select: { id: true, address: true, city: true, state: true } },
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        transaction: { select: { id: true, status: true, salePrice: true } },
        agent: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ document });
  } catch (error) {
    console.error('Error updating document:', error);
    return NextResponse.json({ error: 'Failed to update document' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('leads', 'delete');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id } = await params;
  if (typeof id !== 'string' || !id.trim() || id.length > 128) {
    return NextResponse.json({ error: 'Invalid document id' }, { status: 400 });
  }

  try {
    const existing = await prisma.document.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true, fileUrl: true },
    });
    if (!existing) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

    await prisma.document.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting document:', error);
    return NextResponse.json({ error: 'Failed to delete document' }, { status: 500 });
  }
}
