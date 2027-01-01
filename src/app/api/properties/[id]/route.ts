import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
// requireBrokerageSession (not getSession): every query below filters on
// brokerageId, which is optional on the raw session. An undefined value would make
// Prisma drop the filter and turn `where: { id, brokerageId }` into `where: { id }` —
// a cross-tenant read. The guard's narrowed type makes that unrepresentable.
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parsePropertyPatch } from '@/lib/crm/validate';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('properties', 'read');
  if (auth instanceof NextResponse) return auth;
  const { brokerageId } = auth.session;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid property id' }, { status: 400 });
  }

  try {
    const property = await prisma.property.findUnique({
      where: { id, brokerageId },
      include: {
        listingAgent: {
          select: {
            id: true,
            user: { select: { name: true, email: true } },
          },
        },
        images: { orderBy: { order: 'asc' } },
        statusLogs: { orderBy: { createdAt: 'desc' }, take: 25 },
      },
    });

    if (!property) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }

    return NextResponse.json({ property });
  } catch (error) {
    console.error('Error fetching property:', error);
    return NextResponse.json(
      { error: 'Failed to fetch property' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('properties', 'update');
  if (auth instanceof NextResponse) return auth;
  const { brokerageId } = auth.session;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid property id' }, { status: 400 });
  }

  try {
    const existing = await prisma.property.findUnique({
      where: { id, brokerageId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parsePropertyPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const patch = parsed.value;

    if (patch.contactId !== undefined && patch.contactId !== null) {
      const brokerage = await prisma.brokerage.findUnique({
        where: { id: brokerageId },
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

    if (patch.listingAgentId !== undefined && patch.listingAgentId !== null) {
      const agent = await prisma.agent.findFirst({
        where: { id: patch.listingAgentId, brokerageId },
        select: { id: true },
      });
      if (!agent) {
        return NextResponse.json({ error: 'Listing agent not found' }, { status: 404 });
      }
    }

    const property = await prisma.property.update({
      where: { id },
      data: patch,
      include: { images: true },
    });

    return NextResponse.json({ property });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A property with this MLS number already exists' },
        { status: 409 }
      );
    }
    console.error('Error updating property:', error);
    return NextResponse.json(
      { error: 'Failed to update property' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('properties', 'delete');
  if (auth instanceof NextResponse) return auth;
  const { brokerageId } = auth.session;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid property id' }, { status: 400 });
  }

  try {
    const existing = await prisma.property.findUnique({
      where: { id, brokerageId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }

    await prisma.property.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting property:', error);
    return NextResponse.json(
      { error: 'Failed to delete property' },
      { status: 500 }
    );
  }
}
