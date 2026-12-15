import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

const SEND_STATUSES = ['queued', 'sent', 'failed', 'canceled'];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('campaigns', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json({ error: 'A session with an agent is required' }, { status: 401 });
  }

  const { id } = await params;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { status } = body as { status?: string };

  if (status === undefined || !SEND_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const existing = await prisma.mailSend.findFirst({
    where: { id, agentId: session.agentId },
    select: { id: true, status: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Send not found' }, { status: 404 });
  }

  try {
    const send = await prisma.mailSend.update({
      where: { id },
      data: {
        status,
        // sentAt stamps the transition to sent; cleared if the row returns to queued.
        sentAt: status === 'sent' ? new Date() : null,
      },
      include: {
        template: { select: { id: true, name: true, kind: true, subject: true } },
      },
    });
    return NextResponse.json({ send });
  } catch (error) {
    console.error('Error updating mail send:', error);
    return NextResponse.json({ error: 'Failed to update send' }, { status: 500 });
  }
}
