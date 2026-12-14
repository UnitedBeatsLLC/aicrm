import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { triggerWorkflows } from '@/lib/hypernexus/workflows';
import { isKnownChannel, type InboxChannel } from '@/lib/inbox/threads';

/**
 * S3 Unified inbox — list communications for the session tenant.
 *
 * Tenant scoping goes through Contact (Communication has no tenantId of its
 * own), same chain the rest of the API uses. `?channel=` is one of the schema
 * channel values or `all`; anything else is rejected rather than guessed at.
 */
export async function GET(request: NextRequest) {
  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const channelParam = url.searchParams.get('channel') ?? 'all';
    const contactId = url.searchParams.get('contactId');

    if (channelParam !== 'all' && !isKnownChannel(channelParam)) {
      return NextResponse.json(
        { error: 'channel must be one of: all, email, sms, voice' },
        { status: 400 }
      );
    }

    const where: import('@prisma/client').Prisma.CommunicationWhereInput = {
      contact: { tenantId },
    };
    if (channelParam !== 'all') {
      where.channel = channelParam as InboxChannel;
    }
    if (contactId) {
      where.contactId = contactId;
    }

    const rows = await prisma.communication.findMany({
      where,
      include: { contact: { select: { id: true, firstName: true, lastName: true } } },
      orderBy: { sentAt: 'desc' },
      take: 500,
    });

    return NextResponse.json({
      messages: rows.map((r) => ({
        id: r.id,
        contactId: r.contactId,
        contactFirstName: r.contact.firstName,
        contactLastName: r.contact.lastName,
        channel: r.channel,
        direction: r.direction,
        subject: r.subject,
        body: r.body,
        status: r.status,
        sentAt: r.sentAt,
      })),
    });
  } catch (error) {
    console.error('Error listing communications:', error);
    return NextResponse.json({ error: 'Failed to list communications' }, { status: 500 });
  }
}

/**
 * Record an inbound communication (e.g., a lead replied via SMS/email).
 * This fires HyperNexus "communication_received" workflows.
 *
 * Example: a lead replies "Yes" → workflow updates their stage to Hot.
 */
export async function POST(request: NextRequest) {
  const auth = await requirePermission('inbox', 'create');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  try {
    let __body;
    try {
      __body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const { contactId, channel, body, subject } = __body;

    if (!contactId || !body) {
      return NextResponse.json(
        { error: 'contactId and body are required' },
        { status: 400 }
      );
    }

    // Contact is tenant-scoped (brokerageId left the schema) — resolve the
    // session's tenant through its brokerage and scope by that.
    // Tenant comes from the shared resolver (session -> brokerage -> tenant) and
    // fails CLOSED. The old inline lookup fell back to '' on failure, which either
    // matched orphaned rows or silently created them. See src/lib/auth/tenant.ts.
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId: tenantId },
      include: { leads: true }, // Contact -> Lead is one-to-many since the split
    });

    if (!contact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    const communication = await prisma.communication.create({
      data: {
        contactId,
        direction: 'inbound',
        channel: channel || 'sms',
        subject: subject || null,
        body,
        status: 'received',
      },
    });

    // Trigger HyperNexus workflows
    const workflowResult = await triggerWorkflows({
      event: 'communication_received',
      brokerageId: session.brokerageId,
      contactId,
      leadId: contact.leads?.[0]?.id,
      data: { body, channel: channel || 'sms' },
    });

    return NextResponse.json(
      { communication, workflows: workflowResult },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error recording communication:', error);
    return NextResponse.json(
      { error: 'Failed to record communication' },
      { status: 500 }
    );
  }
}
