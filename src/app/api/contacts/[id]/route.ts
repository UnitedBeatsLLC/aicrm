import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { parseContactPatch } from '@/lib/contacts/query';
import { isValidRouteId } from '@/lib/crm/validate';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('contacts', 'read');
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid contact id' }, { status: 400 });
  }

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const contact = await prisma.contact.findFirst({
      where: { id, tenantId },
      include: {
        leads: {
          include: { stage: true, pipeline: true },
        },
        agent: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
        communications: {
          orderBy: { sentAt: 'desc' },
          take: 50,
        },
        tags: { include: { tag: true } },
      },
    });

    if (!contact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    const primaryLead = contact.leads[0] ?? null;
    return NextResponse.json({
      ...contact,
      isLead: primaryLead != null,
      lead: primaryLead,
    });
  } catch (error) {
    console.error('Error fetching contact:', error);
    return NextResponse.json(
      { error: 'Failed to fetch contact' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('contacts', 'update');
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid contact id' }, { status: 400 });
  }

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const parsedPatch = parseContactPatch(rawBody);
    if (!parsedPatch.ok) {
      return NextResponse.json({ error: parsedPatch.error }, { status: 400 });
    }
    const { contactData, notes: noteText } = parsedPatch.value;

    // Verify contact exists within the authenticated session's tenant.
    const existing = await prisma.contact.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    const hasContactUpdates = Object.keys(contactData).length > 0;
    const contact = hasContactUpdates
      ? await prisma.contact.update({
          where: { id },
          data: contactData,
          include: {
            leads: { include: { stage: true } },
          },
        })
      : await prisma.contact.findUnique({
          where: { id },
          include: {
            leads: { include: { stage: true } },
          },
        });

    // Log activity for changes and optional note text (Contact has no `notes` column;
    // notes are persisted as Activity records).
    if (noteText) {
      await prisma.activity.create({
        data: {
          contactId: id,
          type: 'note',
          description: noteText,
        },
      });
    }
    if (hasContactUpdates) {
      await prisma.activity.create({
        data: {
          contactId: id,
          type: 'note',
          description: `Contact updated: ${Object.keys(contactData).join(', ')}`,
        },
      });
    }

    return NextResponse.json({ contact });
  } catch (error) {
    console.error('Error updating contact:', error);
    return NextResponse.json(
      { error: 'Failed to update contact' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('contacts', 'delete');
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid contact id' }, { status: 400 });
  }

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const existing = await prisma.contact.findFirst({
      where: { id, tenantId },
      select: { id: true, tenantId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    await prisma.contact.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting contact:', error);
    return NextResponse.json(
      { error: 'Failed to delete contact' },
      { status: 500 }
    );
  }
}
