import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parseReminderRulePatch } from '@/lib/crm/validate';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('tasks', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json(
      { error: 'A session with an agent is required' },
      { status: 401 },
    );
  }

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid reminder rule id' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseReminderRulePatch(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const existing = await prisma.reminderRule.findFirst({
      where: { id, agentId: session.agentId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Reminder rule not found' }, { status: 404 });
    }

    const rule = await prisma.reminderRule.update({ where: { id: existing.id }, data: parsed.value });
    return NextResponse.json({ rule });
  } catch (error) {
    console.error('Error updating reminder rule:', error);
    return NextResponse.json({ error: 'Failed to update reminder rule' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('tasks', 'delete');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json(
      { error: 'A session with an agent is required' },
      { status: 401 },
    );
  }

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid reminder rule id' }, { status: 400 });
  }

  try {
    const existing = await prisma.reminderRule.findFirst({
      where: { id, agentId: session.agentId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Reminder rule not found' }, { status: 404 });
    }

    await prisma.reminderRule.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting reminder rule:', error);
    return NextResponse.json({ error: 'Failed to delete reminder rule' }, { status: 500 });
  }
}
