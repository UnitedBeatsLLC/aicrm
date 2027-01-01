import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parseOfferPatch } from '@/lib/crm/validate';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('properties', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid offer id' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseOfferPatch(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const patch = parsed.value;

  try {
    const existing = await prisma.offer.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    if (patch.amount !== undefined) data.amount = patch.amount;
    if (patch.terms !== undefined) data.terms = patch.terms;
    if (patch.status !== undefined) data.status = patch.status;
    if (patch.counterAmount !== undefined) data.counterAmount = patch.counterAmount;
    if (patch.counterTerms !== undefined) data.counterTerms = patch.counterTerms;
    if (patch.contactId !== undefined) data.contactId = patch.contactId;
    if (patch.offeredAt !== undefined) data.offeredAt = patch.offeredAt;

    if (patch.contactId) {
      const brokerage = await prisma.brokerage.findUnique({
        where: { id: session.brokerageId },
        select: { tenantId: true },
      });
      const contact = brokerage
        ? await prisma.contact.findFirst({
            where: { id: patch.contactId, tenantId: brokerage.tenantId },
            select: { id: true },
          })
        : null;
      if (!contact) {
        return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
      }
    }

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
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid offer id' }, { status: 400 });
  }

  try {
    const existing = await prisma.offer.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
    }

    await prisma.offer.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting offer:', error);
    return NextResponse.json({ error: 'Failed to delete offer' }, { status: 500 });
  }
}
