import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parseTransactionPatch } from '@/lib/crm/validate';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid transaction ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseTransactionPatch(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const patch = parsed.value;

  try {
    const existing = await prisma.transaction.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true, propertyId: true },
    });
    if (!existing) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });

    if (patch.propertyId !== undefined && patch.propertyId !== null) {
      const property = await prisma.property.findFirst({
        where: { id: patch.propertyId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!property) return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }

    if (patch.offerId !== undefined && patch.offerId !== null) {
      const offer = await prisma.offer.findFirst({
        where: { id: patch.offerId, brokerageId: session.brokerageId },
        select: { id: true, propertyId: true },
      });
      if (!offer) return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
      const effectivePropertyId =
        patch.propertyId !== undefined ? patch.propertyId : existing.propertyId;
      if (effectivePropertyId && offer.propertyId !== effectivePropertyId) {
        return NextResponse.json(
          { error: 'Offer does not belong to the selected property' },
          { status: 400 }
        );
      }
    }

    if (patch.contactId !== undefined && patch.contactId !== null) {
      const brokerage = await prisma.brokerage.findUnique({
        where: { id: session.brokerageId },
        select: { tenantId: true },
      });
      if (!brokerage) return NextResponse.json({ error: 'Brokerage not found' }, { status: 404 });
      const contact = await prisma.contact.findFirst({
        where: { id: patch.contactId, tenantId: brokerage.tenantId },
        select: { id: true },
      });
      if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    if (patch.agentId !== undefined && patch.agentId !== null) {
      const agentProfile = await prisma.agentProfile.findFirst({
        where: { id: patch.agentId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!agentProfile) {
        return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
      }
    }

    const transaction = await prisma.transaction.update({
      where: { id },
      data: patch,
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
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid transaction ID' }, { status: 400 });
  }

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
