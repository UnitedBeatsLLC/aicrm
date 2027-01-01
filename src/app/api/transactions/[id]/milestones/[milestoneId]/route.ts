import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parseMilestonePatch } from '@/lib/crm/validate';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; milestoneId: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id, milestoneId } = await params;
  if (!isValidRouteId(id) || !isValidRouteId(milestoneId)) {
    return NextResponse.json({ error: 'Invalid milestone ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseMilestonePatch(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const patch = parsed.value;

  try {
    const existing = await prisma.transactionMilestone.findFirst({
      where: { id: milestoneId, transactionId: id },
      include: { transaction: { select: { brokerageId: true } } },
    });
    if (!existing || existing.transaction.brokerageId !== session.brokerageId) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    if (patch.label !== undefined) data.label = patch.label;
    if (patch.dueDate !== undefined) data.dueDate = patch.dueDate;
    if (patch.order !== undefined) data.order = patch.order;
    if (patch.completed !== undefined) {
      data.completedAt = patch.completed ? (existing.completedAt ?? new Date()) : null;
    }

    const milestone = await prisma.transactionMilestone.update({
      where: { id: milestoneId },
      data,
    });

    return NextResponse.json({ milestone });
  } catch (error) {
    console.error('Error updating milestone:', error);
    return NextResponse.json({ error: 'Failed to update milestone' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; milestoneId: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id, milestoneId } = await params;
  if (!isValidRouteId(id) || !isValidRouteId(milestoneId)) {
    return NextResponse.json({ error: 'Invalid milestone ID' }, { status: 400 });
  }

  try {
    const existing = await prisma.transactionMilestone.findFirst({
      where: { id: milestoneId, transactionId: id },
      include: { transaction: { select: { brokerageId: true } } },
    });
    if (!existing || existing.transaction.brokerageId !== session.brokerageId) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    await prisma.transactionMilestone.delete({ where: { id: milestoneId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting milestone:', error);
    return NextResponse.json({ error: 'Failed to delete milestone' }, { status: 500 });
  }
}
