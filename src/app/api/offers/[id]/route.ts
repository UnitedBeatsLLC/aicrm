import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

const OFFER_STATUSES = ['pending', 'countered', 'accepted', 'rejected', 'withdrawn'];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('properties', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  const { id } = await params;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { amount, terms, status, counterAmount, counterTerms, offeredAt, contactId } = body as {
    amount?: number;
    terms?: string | null;
    status?: string;
    counterAmount?: number | null;
    counterTerms?: string | null;
    offeredAt?: string | null;
    contactId?: string | null;
  };

  if (status !== undefined && !OFFER_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }
  if (amount !== undefined && (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0)) {
    return NextResponse.json({ error: 'amount must be a positive number' }, { status: 400 });
  }

  const existing = await prisma.offer.findFirst({
    where: { id, brokerageId: session.brokerageId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
  }

  const data: Record<string, unknown> = {};
  if (amount !== undefined) data.amount = amount;
  if (terms !== undefined) data.terms = terms;
  if (status !== undefined) data.status = status;
  if (counterAmount !== undefined) data.counterAmount = counterAmount;
  if (counterTerms !== undefined) data.counterTerms = counterTerms;
  if (contactId !== undefined) data.contactId = contactId;

  if (offeredAt !== undefined) {
    if (offeredAt === null) {
      data.offeredAt = null;
    } else {
      const when = new Date(offeredAt);
      if (Number.isNaN(when.getTime())) {
        return NextResponse.json({ error: 'Invalid offeredAt' }, { status: 400 });
      }
      data.offeredAt = when;
    }
  }

  if (contactId) {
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

  try {
    const offer = await prisma.offer.update({
      where: { id },
      data,
      include: {
        property: { select: { id: true, address: true, city: true, state: true, listPrice: true, status: true } },
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
    return NextResponse.json({ offer });
  } catch (error) {
    console.error('Error updating offer:', error);
    return NextResponse.json({ error: 'Failed to update offer' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('properties', 'delete');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  const { id } = await params;

  const existing = await prisma.offer.findFirst({
    where: { id, brokerageId: session.brokerageId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
  }

  try {
    await prisma.offer.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting offer:', error);
    return NextResponse.json({ error: 'Failed to delete offer' }, { status: 500 });
  }
}
