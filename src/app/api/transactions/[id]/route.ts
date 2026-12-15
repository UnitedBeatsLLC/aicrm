import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

const TRANSACTION_STATUSES = ['under_contract', 'closed', 'canceled'];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id } = await params;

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
    const existing = await prisma.transaction.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!existing) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });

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

    const data: Record<string, unknown> = {};
    if (propertyId !== undefined) data.propertyId = propertyId;
    if (contactId !== undefined) data.contactId = contactId;
    if (offerId !== undefined) data.offerId = offerId;
    if (agentId !== undefined) data.agentId = agentId;
    if (status !== undefined) data.status = status;
    if (salePrice !== undefined) data.salePrice = salePrice;
    if (contractDate !== undefined) data.contractDate = contractDate ? new Date(contractDate) : null;
    if (closeDate !== undefined) data.closeDate = closeDate ? new Date(closeDate) : null;
    if (commissionPercent !== undefined) data.commissionPercent = commissionPercent;
    if (commissionAmount !== undefined) data.commissionAmount = commissionAmount;
    if (notes !== undefined) data.notes = notes;

    const transaction = await prisma.transaction.update({
      where: { id },
      data,
      include: {
        property: { select: { id: true, address: true, city: true, state: true, listPrice: true, status: true } },
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        offer: { select: { id: true, amount: true, status: true } },
        agent: { select: { id: true, firstName: true, lastName: true, email: true } },
        milestones: { orderBy: { order: 'asc' } },
      },
    });

    return NextResponse.json({ transaction });
  } catch (error) {
    console.error('Error updating transaction:', error);
    return NextResponse.json({ error: 'Failed to update transaction' }, { status: 500 });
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

  try {
    const existing = await prisma.transaction.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!existing) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });

    await prisma.transaction.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting transaction:', error);
    return NextResponse.json({ error: 'Failed to delete transaction' }, { status: 500 });
  }
}
