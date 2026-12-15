import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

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

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { templateId, recipientName, recipientAddress, segmentLabel } = body as {
    templateId?: string;
    recipientName?: string;
    recipientAddress?: string;
    segmentLabel?: string | null;
  };

  if (!templateId) {
    return NextResponse.json({ error: 'templateId is required' }, { status: 400 });
  }
  if (!recipientName || typeof recipientName !== 'string' || !recipientName.trim()) {
    return NextResponse.json({ error: 'recipientName is required' }, { status: 400 });
  }
  if (!recipientAddress || typeof recipientAddress !== 'string' || !recipientAddress.trim()) {
    return NextResponse.json({ error: 'recipientAddress is required' }, { status: 400 });
  }

  // Ownership check: the template must belong to this session's agent.
  const template = await prisma.mailTemplate.findFirst({
    where: { id: templateId, agentId: session.agentId },
    select: { id: true },
  });
  if (!template) {
    return NextResponse.json({ error: 'Template not found' }, { status: 404 });
  }

  try {
    const send = await prisma.mailSend.create({
      data: {
        agentId: session.agentId,
        templateId,
        recipientName: recipientName.trim(),
        recipientAddress: recipientAddress.trim(),
        segmentLabel: segmentLabel?.trim() || null,
        status: 'queued',
      },
      include: {
        template: { select: { id: true, name: true, kind: true, subject: true } },
      },
    });
    return NextResponse.json({ send }, { status: 201 });
  } catch (error) {
    console.error('Error creating mail send:', error);
    return NextResponse.json({ error: 'Failed to queue send' }, { status: 500 });
  }
}
