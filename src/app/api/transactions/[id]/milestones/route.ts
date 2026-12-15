import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id } = await params;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { label, dueDate, order } = body as {
    label?: string;
    dueDate?: string | null;
    order?: number;
  };

  if (!label || typeof label !== 'string' || !label.trim()) {
    return NextResponse.json({ error: 'label is required' }, { status: 400 });
  }

  try {
    const transaction = await prisma.transaction.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!transaction) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });

    const maxOrder = await prisma.transactionMilestone.aggregate({
      where: { transactionId: id },
      _max: { order: true },
    });

    const milestone = await prisma.transactionMilestone.create({
      data: {
        transactionId: id,
        label: label.trim(),
        order: typeof order === 'number' ? order : (maxOrder._max.order ?? -1) + 1,
        dueDate: dueDate ? new Date(dueDate) : null,
      },
    });

    return NextResponse.json({ milestone }, { status: 201 });
  } catch (error) {
    console.error('Error creating milestone:', error);
    return NextResponse.json({ error: 'Failed to create milestone' }, { status: 500 });
  }
}
