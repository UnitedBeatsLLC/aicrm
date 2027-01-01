import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parseMilestoneCreate } from '@/lib/crm/validate';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid transaction ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseMilestoneCreate(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const transaction = await prisma.transaction.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!transaction) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });

    let order = parsed.value.order;
    if (order === null) {
      const maxOrder = await prisma.transactionMilestone.aggregate({
        where: { transactionId: id },
        _max: { order: true },
      });
      order = (maxOrder._max.order ?? -1) + 1;
    }

    const milestone = await prisma.transactionMilestone.create({
      data: {
        transactionId: id,
        label: parsed.value.label,
        order,
        dueDate: parsed.value.dueDate,
      },
    });

    return NextResponse.json({ milestone }, { status: 201 });
  } catch (error) {
    console.error('Error creating milestone:', error);
    return NextResponse.json({ error: 'Failed to create milestone' }, { status: 500 });
  }
}
