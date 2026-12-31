import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { parseTaskCreate, TASK_STATUSES, TASK_TYPES } from '@/lib/crm/validate';

export async function GET(request: NextRequest) {
  const auth = await requirePermission('tasks', 'read');
  if (auth instanceof NextResponse) return auth;
  const { session } = auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!session.agentId) {
    return NextResponse.json({ tasks: [] });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status')?.trim() || null;
  const type = searchParams.get('type')?.trim() || null;
  const contactId = searchParams.get('contactId')?.trim() || null;
  const overdue = searchParams.get('overdue') === 'true';

  if (status && !(TASK_STATUSES as readonly string[]).includes(status)) {
    return NextResponse.json(
      { error: `Invalid status. Expected one of: ${TASK_STATUSES.join(', ')}` },
      { status: 400 }
    );
  }
  if (type && !(TASK_TYPES as readonly string[]).includes(type)) {
    return NextResponse.json(
      { error: `Invalid task type. Expected one of: ${TASK_TYPES.join(', ')}` },
      { status: 400 }
    );
  }

  try {
    const agent = await prisma.agent.findFirst({
      where: { id: session.agentId, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!agent) {
      return NextResponse.json({ tasks: [] });
    }

    const where: import('@prisma/client').Prisma.TaskWhereInput = {
      agentId: agent.id,
      OR: [{ contactId: null }, { contact: { tenantId } }],
    };

    if (status) where.status = status;
    if (type) where.type = type;
    if (contactId) where.contactId = contactId;
    if (overdue) {
      where.dueDate = { lt: new Date() };
      where.status = { not: 'completed' };
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        contact: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: [{ dueDate: 'asc' }, { priority: 'asc' }],
    });

    return NextResponse.json({ tasks });
  } catch (error) {
    console.error('Error fetching tasks:', error);
    return NextResponse.json(
      { error: 'Failed to fetch tasks' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('tasks', 'create');
  if (auth instanceof NextResponse) return auth;
  const { session } = auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!session.agentId) {
    return NextResponse.json(
      { error: 'Agent profile required to create tasks' },
      { status: 400 }
    );
  }

  try {
    const agent = await prisma.agent.findFirst({
      where: { id: session.agentId, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!agent) {
      return NextResponse.json(
        { error: 'Agent profile does not belong to this brokerage' },
        { status: 403 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseTaskCreate(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { title, description, dueDate, priority, type, contactId } = parsed.value;

    if (contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: contactId, tenantId },
        select: { id: true },
      });
      if (!contact) {
        return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
      }
    }

    const task = await prisma.task.create({
      data: {
        agentId: agent.id,
        title,
        description,
        dueDate,
        priority,
        type,
        contactId,
      },
      include: {
        contact: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error('Error creating task:', error);
    return NextResponse.json(
      { error: 'Failed to create task' },
      { status: 500 }
    );
  }
}
