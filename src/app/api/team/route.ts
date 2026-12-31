import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { parseTeamCreate } from '@/lib/crm/validate';

export async function GET() {
  const auth = await requirePermission('team', 'read');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  try {
    const agents = await prisma.agent.findMany({
      where: { brokerageId: session.brokerageId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        team: true,
        managedContacts: { select: { id: true } },
        _count: {
          select: { managedContacts: true, tasks: true, listedProperties: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const teams = await prisma.team.findMany({
      where: { brokerageId: session.brokerageId },
      include: {
        leadAgent: {
          select: { id: true, user: { select: { id: true, name: true, email: true } } },
        },
        agents: {
          include: {
            user: { select: { name: true, email: true } },
          },
        },
      },
    });

    return NextResponse.json({ agents, teams });
  } catch (error) {
    console.error('Error fetching team:', error);
    return NextResponse.json(
      { error: 'Failed to fetch team' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('team', 'manage');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseTeamCreate(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { name, leadAgentId } = parsed.value;
    const rawObj = body as Record<string, unknown>;
    const leadExplicitlyCleared = 'leadAgentId' in rawObj && (rawObj.leadAgentId === null || rawObj.leadAgentId === '');

    let resolvedLeadAgentId: string | null = null;
    if (leadAgentId) {
      const leadAgent = await prisma.agent.findFirst({
        where: { id: leadAgentId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!leadAgent) {
        return NextResponse.json({ error: 'Lead agent not found' }, { status: 404 });
      }
      resolvedLeadAgentId = leadAgent.id;
    } else if (!leadExplicitlyCleared && session.agentId) {
      const fallbackAgent = await prisma.agent.findFirst({
        where: { id: session.agentId, brokerageId: session.brokerageId, ledTeam: null },
        select: { id: true },
      });
      resolvedLeadAgentId = fallbackAgent?.id ?? null;
    }

    const team = await prisma.team.create({
      data: {
        name,
        brokerageId: session.brokerageId,
        leadAgentId: resolvedLeadAgentId,
      },
      include: {
        leadAgent: {
          select: { id: true, user: { select: { id: true, name: true, email: true } } },
        },
        agents: true,
      },
    });

    return NextResponse.json({ team }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'This agent already leads another team' },
        { status: 409 }
      );
    }
    console.error('Error creating team:', error);
    return NextResponse.json(
      { error: 'Failed to create team' },
      { status: 500 }
    );
  }
}
