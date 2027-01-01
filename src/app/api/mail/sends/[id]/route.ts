import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parseMailSendPatch } from '@/lib/crm/validate';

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
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid send id' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseMailSendPatch(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { status } = parsed.value;

  try {
    const existing = await prisma.mailSend.findFirst({
      where: { id, agentId: session.agentId },
      select: { id: true, status: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Send not found' }, { status: 404 });
    }

    const send = await prisma.mailSend.update({
      where: { id: existing.id },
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
