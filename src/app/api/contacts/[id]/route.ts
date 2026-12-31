import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { sanitizeContactPatch } from '@/lib/contacts/query';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('contacts', 'read');
  if (auth instanceof NextResponse) return auth;
  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const contact = await prisma.contact.findUnique({
      where: { id },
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

    if (!contact || contact.tenantId !== tenantId) {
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
  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const contactData = sanitizeContactPatch(body);
    const noteText =
      body && typeof body === 'object' && typeof (body as Record<string, unknown>).notes === 'string'
        ? ((body as Record<string, unknown>).notes as string).trim()
        : '';

    // Verify contact exists within the authenticated session's tenant.
    const existing = await prisma.contact.findUnique({
      where: { id },
    });

    if (!existing || existing.tenantId !== tenantId) {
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
  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const existing = await prisma.contact.findUnique({
      where: { id },
      select: { id: true, tenantId: true },
    });

    if (!existing || existing.tenantId !== tenantId) {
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
