import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; milestoneId: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id, milestoneId } = await params;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { label, dueDate, order, completed } = body as {
    label?: string;
    dueDate?: string | null;
    order?: number;
    completed?: boolean;
  };

  if (label !== undefined && (typeof label !== 'string' || !label.trim())) {
    return NextResponse.json({ error: 'label must be a non-empty string' }, { status: 400 });
  }
  if (order !== undefined && (!Number.isInteger(order) || order < 0)) {
    return NextResponse.json({ error: 'order must be a non-negative integer' }, { status: 400 });
  }

  try {
    const existing = await prisma.transactionMilestone.findFirst({
      where: { id: milestoneId, transactionId: id },
      include: { transaction: { select: { brokerageId: true } } },
    });
    if (!existing || existing.transaction.brokerageId !== session.brokerageId) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    if (label !== undefined) data.label = label.trim();
    if (dueDate !== undefined) data.dueDate = dueDate ? new Date(dueDate) : null;
    if (order !== undefined) data.order = order;
    if (completed !== undefined) {
      data.completedAt = completed ? (existing.completedAt ?? new Date()) : null;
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
