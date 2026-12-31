import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { parseMailSendCreate } from '@/lib/crm/validate';

// M6 — direct mail send queue. Records intent (recipient + address + template);
// actual postage/printing is gated on an external provider (BLOCKED-ON-ROBERT).

export async function GET() {
  const auth = await requirePermission('campaigns', 'read');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json({ error: 'A session with an agent is required' }, { status: 401 });
  }

  try {
    const sends = await prisma.mailSend.findMany({
      where: { agentId: session.agentId },
      include: {
        template: { select: { id: true, name: true, kind: true, subject: true } },
      },
      orderBy: { queuedAt: 'desc' },
    });
    return NextResponse.json({ sends });
  } catch (error) {
    console.error('Error fetching mail sends:', error);
    return NextResponse.json({ error: 'Failed to fetch send queue' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('campaigns', 'create');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json({ error: 'A session with an agent is required' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseMailSendCreate(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { templateId, recipientName, recipientAddress, segmentLabel } = parsed.value;

  try {
    // Ownership check: the template must belong to this session's agent.
    const template = await prisma.mailTemplate.findFirst({
      where: { id: templateId, agentId: session.agentId },
      select: { id: true },
    });
    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    const send = await prisma.mailSend.create({
      data: {
        agentId: session.agentId,
        templateId,
        recipientName,
        recipientAddress,
        segmentLabel,
        status: 'queued',
      },
      include: {
        template: { select: { id: true, name: true, kind: true, subject: true } },
      },
    });
    return NextResponse.json({ send }, { status: 201 });
  } catch (error: unknown) {
    const code = (error as { code?: string } | null)?.code;
    if (code === 'P2003') {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }
    console.error('Error creating mail send:', error);
    return NextResponse.json({ error: 'Failed to queue send' }, { status: 500 });
  }
}
