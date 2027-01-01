import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parseTeamAgentPatch } from '@/lib/crm/validate';

async function countOtherBrokerageAdmins(brokerageId: string, excludeUserId: string): Promise<number> {
  return prisma.user.count({
    where: {
      role: 'brokerage_admin',
      agentProfile: { brokerageId },
      NOT: { id: excludeUserId },
    },
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // requireBrokerageSession (not getSession): these handlers filter on brokerageId,
  // which is optional on the raw session. Prisma DROPS an undefined filter, so a
  // missing value would silently widen the query to every tenant — a cross-tenant
  // read that looks like a working feature. The guard's narrowed type prevents it.
  const auth = await requirePermission('team', 'manage');
  if (auth instanceof NextResponse) return auth;
  // session is now a BrokerageSession: brokerageId is a non-optional string here.
  const { session } = auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid agent ID' }, { status: 400 });
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseTeamAgentPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const patch = parsed.value;

    // Verify the agent belongs to the same brokerage
    const existing = await prisma.agent.findFirst({
      where: { id, brokerageId: session.brokerageId },
      include: { user: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    if (patch.teamId !== undefined && patch.teamId !== null) {
      const team = await prisma.team.findFirst({
        where: { id: patch.teamId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!team) {
        return NextResponse.json({ error: 'Team not found' }, { status: 404 });
      }
    }

    if (patch.role !== undefined && existing.user) {
      if (existing.user.role === 'brokerage_admin' && patch.role !== 'brokerage_admin') {
        const otherAdmins = await countOtherBrokerageAdmins(session.brokerageId, existing.user.id);
        if (otherAdmins === 0) {
          return NextResponse.json(
            { error: 'Cannot demote the last brokerage admin' },
            { status: 400 }
          );
        }
      }
    }

    const agent = await prisma.$transaction(async (tx) => {
      if (patch.role !== undefined && existing.user) {
        await tx.user.update({
          where: { id: existing.user.id },
          data: { role: patch.role },
        });
      }

      return tx.agent.update({
        where: { id },
        data: {
          ...(patch.teamId !== undefined && { teamId: patch.teamId }),
          ...(patch.commissionSplit !== undefined && { commissionSplit: patch.commissionSplit }),
          ...(patch.title !== undefined && { title: patch.title }),
        },
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          team: true,
        },
      });
    });

    return NextResponse.json({ agent });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'This agent already holds a unique role assignment' },
        { status: 409 }
      );
    }
    console.error('Error updating agent:', error);
    return NextResponse.json(
      { error: 'Failed to update agent' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // requireBrokerageSession (not getSession): these handlers filter on brokerageId,
  // which is optional on the raw session. Prisma DROPS an undefined filter, so a
  // missing value would silently widen the query to every tenant — a cross-tenant
  // read that looks like a working feature. The guard's narrowed type prevents it.
  const auth = await requirePermission('team', 'manage');
  if (auth instanceof NextResponse) return auth;
  // session is now a BrokerageSession: brokerageId is a non-optional string here.
  const { session } = auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid agent ID' }, { status: 400 });
  }

  try {
    const existing = await prisma.agent.findFirst({
      where: { id, brokerageId: session.brokerageId },
      include: { user: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    // Don't allow deleting yourself
    if (id === session.agentId || existing.userId === session.userId) {
      return NextResponse.json(
        { error: 'You cannot remove yourself from the brokerage' },
        { status: 400 }
      );
    }

    if (existing.user?.role === 'brokerage_admin') {
      const otherAdmins = await countOtherBrokerageAdmins(session.brokerageId, existing.user.id);
      if (otherAdmins === 0) {
        return NextResponse.json(
          { error: 'Cannot remove the last brokerage admin' },
          { status: 400 }
        );
      }
    }

    await prisma.agent.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2003') {
      return NextResponse.json(
        { error: 'Reassign this agent\'s owned records before removing them' },
        { status: 409 }
      );
    }
    console.error('Error removing agent:', error);
    return NextResponse.json(
      { error: 'Failed to remove agent' },
      { status: 500 }
    );
  }
}
