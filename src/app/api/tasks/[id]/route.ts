import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission, type BrokerageSession } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { isValidRouteId, parseTaskPatch } from '@/lib/crm/validate';

type AgentContext =
  | { ok: true; agentId: string; tenantId: string }
  | { ok: false; response: NextResponse };

async function resolveAuthorizedAgent(session: BrokerageSession): Promise<AgentContext> {
  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }
  if (!session.agentId) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'A session with an agent is required' }, { status: 401 }),
    };
  }

  const agent = await prisma.agent.findFirst({
    where: { id: session.agentId, brokerageId: session.brokerageId },
    select: { id: true },
  });
  if (!agent) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Agent profile does not belong to this brokerage' },
        { status: 403 }
      ),
    };
  }

  return { ok: true, agentId: agent.id, tenantId };
}

// GET was missing here while every other `[id]` route (contacts, campaigns,
// properties, secrets) exposes the full GET/PATCH/DELETE trio.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('tasks', 'read');
  if (auth instanceof NextResponse) return auth;

  const agentCtx = await resolveAuthorizedAgent(auth.session);
  if (!agentCtx.ok) return agentCtx.response;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
  }

  try {
    const task = await prisma.task.findFirst({
      where: {
        id,
        agentId: agentCtx.agentId,
        OR: [{ contactId: null }, { contact: { tenantId: agentCtx.tenantId } }],
      },
      include: {
        contact: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json({ task });
  } catch (error) {
    console.error('Task GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch task' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('tasks', 'update');
  if (auth instanceof NextResponse) return auth;

  const agentCtx = await resolveAuthorizedAgent(auth.session);
  if (!agentCtx.ok) return agentCtx.response;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
  }

  try {
    const existing = await prisma.task.findFirst({
      where: {
        id,
        agentId: agentCtx.agentId,
        OR: [{ contactId: null }, { contact: { tenantId: agentCtx.tenantId } }],
      },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseTaskPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const patch = parsed.value;

    if (patch.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: patch.contactId, tenantId: agentCtx.tenantId },
        select: { id: true },
      });
      if (!contact) {
        return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
      }
    }

    const task = await prisma.task.update({
      where: { id },
      data: {
        ...(patch.title !== undefined && { title: patch.title }),
        ...(patch.description !== undefined && { description: patch.description }),
        ...(patch.dueDate !== undefined && { dueDate: patch.dueDate }),
        ...(patch.priority !== undefined && { priority: patch.priority }),
        ...(patch.status !== undefined && { status: patch.status }),
        ...(patch.type !== undefined && { type: patch.type }),
        ...(patch.contactId !== undefined && { contactId: patch.contactId }),
      },
      include: {
        contact: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ task });
  } catch (error) {
    console.error('Error updating task:', error);
    return NextResponse.json(
      { error: 'Failed to update task' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('tasks', 'delete');
  if (auth instanceof NextResponse) return auth;

  const agentCtx = await resolveAuthorizedAgent(auth.session);
  if (!agentCtx.ok) return agentCtx.response;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
  }

  try {
    const existing = await prisma.task.findFirst({
      where: {
        id,
        agentId: agentCtx.agentId,
        OR: [{ contactId: null }, { contact: { tenantId: agentCtx.tenantId } }],
      },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    await prisma.task.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting task:', error);
    return NextResponse.json(
      { error: 'Failed to delete task' },
      { status: 500 }
    );
  }
}
